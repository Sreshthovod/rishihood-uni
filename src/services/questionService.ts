import { ActivityLog } from '../domain/activityLog';
import { buildItemHistory } from '../domain/itemHistory';
import { MemoryRecord } from '../domain/memoryBank';
import { PatientProfile } from '../types/sneha';
import { buildQuestionContext } from '../shared/questions/context';
import { ruleQuestions } from '../shared/questions/rules';
import { ChosenQuestion, chooseTodayQuestions } from '../shared/questions/select';
import { checkGenerated, questionProblems } from '../shared/questions/validate';
import { AUTOMATIC_REVIEWER, PersonalQuestion, QuestionContext, questionUse } from '../shared/questions/types';
import { AiQuestionConsent, QuestionRepository } from '../data/repo/questionRepository';
import { practiceTopics } from './practiceTopics';
import { sessionPhotoPool } from './sessionPhotos';

/**
 * Personal conversation questions on the device: today's choice (rule-based + AI + built-in) and
 * Gemini questions (with the caregiver's consent). AI questions are used as Gemini writes them
 * automatically (consent v2); the caregiver can stop any of them.
 */

export interface TodayInputs {
  profile: PatientProfile;
  memoryBank: MemoryRecord[];
  log: ActivityLog;
  timeZone: string;
  today: string;
  easierDay: boolean;
  /** Stored AI questions (any status); approved ones are asked (older "suggested" ones once they pass the checks again). */
  bank: PersonalQuestion[];
  /** Built-in questions used when there is not enough personal information. */
  builtins: PersonalQuestion[];
  now: string;
}

/** Topic of a conversation question id: rule-based ids carry it ("rule:<ref>:<lang>"), AI ones come from the bank. */
function refOfQuestion(id: string, bank: PersonalQuestion[]): string | null {
  if (id.startsWith('rule:')) return id.slice(5, id.lastIndexOf(':'));
  return bank.find(q => q.id === id)?.topic.ref ?? null;
}

/** At most this many photos get a picture question per generation (the request allows 12). */
export const MAX_PHOTOS_PER_GENERATION = 12;

/**
 * Everything a question may be about, plus what the patient is practising in any activity
 * (services/practiceTopics.ts) and the photos for the picture step (practised ones first).
 */
export function questionContextFor(input: Omit<TodayInputs, 'builtins' | 'today' | 'now'>): QuestionContext {
  const photos = buildItemHistory(input.log, { patientId: input.profile.id, timeZone: input.timeZone, activityType: 'photo_recall' });
  const talks = buildItemHistory(input.log, { patientId: input.profile.id, timeZone: input.timeZone, activityType: 'conversation' });
  const byRecent = [...talks.values()].sort((a, b) => (b.lastShownDay ?? '').localeCompare(a.lastShownDay ?? ''));
  const refs = (list: typeof byRecent) => [...new Set(list.map(h => refOfQuestion(h.key, input.bank)).filter((r): r is string => Boolean(r)))];
  const base = buildQuestionContext({
    profile: input.profile,
    memoryBank: input.memoryBank,
    practicePhotoIds: [],
    recentRefs: refs(byRecent),
    notUnderstoodRefs: refs(byRecent.filter(h => h.lastNotUnderstood)),
    easierDay: input.easierDay
  });
  const practice = practiceTopics({
    log: input.log, patientId: input.profile.id, timeZone: input.timeZone, topics: base.topics, topicsToAvoid: base.topicsToAvoid
  });
  const pool = sessionPhotoPool(input.profile, input.memoryBank, new Set(base.topics.map(t => t.ref)));
  const practised = (id: string) => photos.get(id)?.lastResult === 'practice';
  return {
    ...base,
    topics: [...base.topics, ...practice.extraTopics],
    practiceRefs: practice.practiceRefs,
    practiceNotes: practice.notes,
    photos: [...pool].sort((a, b) => Number(practised(b.id)) - Number(practised(a.id)))
      .slice(0, MAX_PHOTOS_PER_GENERATION).map(p => ({ ref: p.ref, about: p.about }))
  };
}

/** Questions that may be asked: approved ones, and older "suggested" ones (if their topic still exists). */
export function usableBank(bank: PersonalQuestion[], ctx: QuestionContext): PersonalQuestion[] {
  return bank.flatMap(q => {
    if (q.status === 'approved') return [q];
    if (q.status !== 'suggested') return [];
    const problems = questionProblems({ topic_ref: q.topic.ref, text: q.text, hint: q.hint, reply: q.reply, chips: q.chips, gentle: q.gentle, use: questionUse(q) }, { ...ctx, easierDay: false });
    return problems.length ? [] : [{ ...q, status: 'approved' as const, reviewed_by: AUTOMATIC_REVIEWER }];
  });
}

/** Today's personal questions (after the warm opener). */
export function todayQuestions(input: TodayInputs, count = 2): { ctx: QuestionContext; chosen: ChosenQuestion[] } {
  const ctx = questionContextFor(input);
  const history = buildItemHistory(input.log, { patientId: input.profile.id, timeZone: input.timeZone, activityType: 'conversation' });
  const candidates = [...ruleQuestions(ctx, input.profile.id, input.now), ...usableBank(input.bank, ctx)];
  return { ctx, chosen: chooseTodayQuestions({ candidates, builtins: input.builtins, history, ctx, today: input.today, count }) };
}

export interface SuggestDeps {
  repo: QuestionRepository;
  generate: ((context: QuestionContext, count: number, consentVersion: 'v1' | 'v2' | 'v3') => Promise<{ accepted: unknown[]; rejected: { text: string; reasons: string[] }[]; model_id: string; prompt_version: string }>) | null;
  newId: () => string;
  now: () => string;
}

export class QuestionError extends Error {}

/**
 * Asks the server's language model for conversation questions and one question per photo. Requires
 * the caregiver's consent. Everything is checked again here; questions that pass are saved as
 * approved by the automatic checks and can be asked straight away (the caregiver can stop any of them).
 */
export async function generateWithGemini(deps: SuggestDeps, patientId: string, ctx: QuestionContext, count = 4) {
  const consent = await deps.repo.getConsent(patientId);
  if (!consent) throw new QuestionError('Give consent first: details about this person are sent to Google Gemini.');
  if (!deps.generate) throw new QuestionError('Sign in to the SNEHA cloud account to use Gemini questions.');
  if (ctx.topics.length === 0) throw new QuestionError('Add family, places or interests in Caregiver Setup first; questions are about them.');

  const res = await deps.generate(ctx, count, consent.statement_version);
  const checked = checkGenerated({ questions: res.accepted }, ctx);
  if ('error' in checked) throw new QuestionError(checked.error);
  const existing = new Set((await deps.repo.listQuestions(patientId)).map(q => q.text.trim().toLowerCase()));
  const at = deps.now();
  const added: PersonalQuestion[] = checked.accepted
    .filter(q => !existing.has(q.text.trim().toLowerCase()))
    .map(q => ({
      id: deps.newId(), patient_id: patientId, source: 'ai', status: 'approved', language: ctx.language,
      text: q.text, hint: q.hint, reply: q.reply, chips: q.chips, topic: { kind: q.kind, ref: q.topic_ref }, gentle: q.gentle,
      model_id: res.model_id, prompt_version: res.prompt_version, created_at: at, reviewed_by: AUTOMATIC_REVIEWER, reviewed_at: at,
      notes: ['Made automatically by Gemini; asked as written.'], use: q.use
    }));
  await deps.repo.saveQuestions(added);
  return { added, rejected: [...res.rejected, ...checked.rejected] };
}

export async function giveConsent(repo: QuestionRepository, patientId: string, givenBy: string, at: string) {
  const consent: AiQuestionConsent = { patient_id: patientId, statement_version: 'v3', given_by: givenBy, at };
  await repo.setConsent(consent, patientId);
  return consent;
}

export const withdrawConsent = (repo: QuestionRepository, patientId: string) => repo.setConsent(null, patientId);

/** Approve, reject or retire a stored AI question. Rejected and retired ones are never asked. */
export async function reviewQuestion(repo: QuestionRepository, q: PersonalQuestion, status: 'approved' | 'rejected' | 'retired', by: string, at: string) {
  const next = { ...q, status, reviewed_by: by, reviewed_at: at };
  await repo.saveQuestions([next]);
  return next;
}

/**
 * The caregiver's own wording. It must pass the same checks as AI suggestions (not about a topic to
 * avoid, no quizzing, health or clinical words); it is then approved, with the caregiver as reviewer.
 */
export async function editQuestion(repo: QuestionRepository, q: PersonalQuestion, edit: { text: string; hint: string }, ctx: QuestionContext, by: string, at: string) {
  const next = { ...q, text: edit.text.trim(), hint: edit.hint.trim() };
  const problems = questionProblems({ topic_ref: next.topic.ref, text: next.text, hint: next.hint, reply: next.reply, chips: next.chips, gentle: next.gentle }, { ...ctx, easierDay: false });
  if (!next.text || next.text.length > 200 || !next.hint || next.hint.length > 200) problems.push('use 1 to 200 characters for the question and the hint');
  if (problems.length) throw new QuestionError(`This wording cannot be used: ${problems.join('; ')}.`);
  return reviewQuestion(repo, next, 'approved', by, at);
}
