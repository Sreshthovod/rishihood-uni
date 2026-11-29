import { AutoQuestionState, QuestionRepository } from '../data/repo/questionRepository';
import { AUTOMATIC_REVIEWER, QuestionContext } from '../shared/questions/types';
import { generateWithGemini, QuestionError, SuggestDeps } from './questionService';

/**
 * Automatic Gemini questions for the next session (no caregiver approval, asked as written; consent v3).
 * Runs in the background after an activity session ends and when the patient session opens, and only
 * when something changed: a new day, a new mistake to practise, new photos or topics, or a harder day.
 * A failure changes nothing: the rule-based and earlier questions are used.
 */

export const AUTO_RUNS_PER_DAY = 4;
/** Automatic questions never asked within this many days are retired, so the bank stays small and fresh. */
export const STALE_AFTER_DAYS = 14;
export const CHAT_QUESTIONS_PER_RUN = 4;

export type AutoResult =
  | { ran: true; accepted: number; dropped: number }
  | { ran: false; reason: 'no_consent' | 'needs_new_consent' | 'signed_out' | 'offline' | 'no_topics' | 'up_to_date' | 'daily_limit' | 'busy' | 'failed'; message?: string };

export interface AutoDeps extends SuggestDeps {
  repo: QuestionRepository;
  online: () => boolean;
}

/** What the next questions depend on; a change means new questions are worth asking for. */
export function questionFingerprint(ctx: QuestionContext): string {
  return JSON.stringify([
    ctx.language, ctx.honorific, ctx.easierDay,
    ctx.topics.map(t => t.ref).sort(),
    ctx.practiceRefs,
    (ctx.photos ?? []).map(p => `${p.ref}=${p.about}`)
  ]);
}

const running = new Set<string>();

export async function ensureFreshQuestions(
  deps: AutoDeps,
  input: { patientId: string; ctx: QuestionContext; today: string; askedIds: Set<string>; force?: boolean }
): Promise<AutoResult> {
  const { repo } = deps;
  const { patientId, ctx, today } = input;
  const consent = await repo.getConsent(patientId);
  if (!consent) return { ran: false, reason: 'no_consent' };
  if (consent.statement_version !== 'v3') return { ran: false, reason: 'needs_new_consent' };
  if (!deps.generate) return { ran: false, reason: 'signed_out' };
  if (!deps.online()) return { ran: false, reason: 'offline' };
  if (ctx.topics.length === 0) return { ran: false, reason: 'no_topics' };

  const fingerprint = questionFingerprint(ctx);
  const prev = await repo.getAutoState(patientId);
  const sameDay = prev?.day === today;
  // The caregiver's "Make new questions now" (force) always asks; the server's daily limit still applies
  if (!input.force && sameDay && prev!.fingerprint === fingerprint) return { ran: false, reason: 'up_to_date' };
  if (!input.force && sameDay && prev!.runs >= AUTO_RUNS_PER_DAY) return { ran: false, reason: 'daily_limit' };
  if (running.has(patientId)) return { ran: false, reason: 'busy' };

  running.add(patientId);
  const at = deps.now();
  const runs = (sameDay ? prev!.runs : 0) + 1;
  try {
    const { added, rejected } = await generateWithGemini(deps, patientId, ctx, CHAT_QUESTIONS_PER_RUN);
    await retireStale(repo, patientId, at, input.askedIds);
    await repo.setAutoState(patientId, { day: today, fingerprint, runs, lastRun: { at, accepted: added.length, dropped: rejected.length, error: null } });
    return { ran: true, accepted: added.length, dropped: rejected.length };
  } catch (e) {
    const message = e instanceof Error ? e.message : 'error';
    // A failed run still counts (no retry storm); the fingerprint is kept so a later change retries.
    const state: AutoQuestionState = { day: today, fingerprint: prev?.day === today ? prev.fingerprint : '', runs, lastRun: { at, accepted: 0, dropped: 0, error: message } };
    await repo.setAutoState(patientId, state);
    return { ran: false, reason: 'failed', message: e instanceof QuestionError ? message : `Gemini could not make questions: ${message}` };
  } finally {
    running.delete(patientId);
  }
}

async function retireStale(repo: QuestionRepository, patientId: string, now: string, askedIds: Set<string>) {
  const cutoff = new Date(Date.parse(now) - STALE_AFTER_DAYS * 86_400_000).toISOString();
  const stale = (await repo.listQuestions(patientId)).filter(q =>
    q.reviewed_by === AUTOMATIC_REVIEWER && q.status === 'approved' && q.created_at < cutoff && !askedIds.has(q.id));
  if (stale.length) await repo.saveQuestions(stale.map(q => ({ ...q, status: 'retired' as const, notes: [...q.notes, 'Retired automatically: not asked for 14 days.'] })));
}

/** Short caregiver-facing text for why no automatic run happened. */
export const AUTO_REASON_TEXT: Record<Exclude<AutoResult, { ran: true }>['reason'], string> = {
  no_consent: 'Give consent below to let SNEHA make questions with Gemini.',
  needs_new_consent: 'Gemini questions are now asked automatically and as written; please agree to the updated consent below.',
  signed_out: 'Sign in to the SNEHA cloud account; Gemini questions are made through the SNEHA server.',
  offline: 'Offline: the next questions will be made when the device is back online.',
  no_topics: 'Add family, places, interests or photos with a short description in Caregiver Setup.',
  up_to_date: 'Questions are up to date for today.',
  daily_limit: `Questions were already refreshed ${AUTO_RUNS_PER_DAY} times today.`,
  busy: 'Making questions…',
  failed: 'Gemini could not make questions this time; the built-in and earlier questions are used.'
};
