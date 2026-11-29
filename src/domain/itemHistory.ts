import { ActivityAttempt, ActivityLog, RecordedActivityType } from './activityLog.js';
import { localDayKey } from './metrics.js';

/**
 * Item-level personalisation (`personal-v1`): which photos, objects, patterns, story questions,
 * routine steps and conversation questions to show today, from how each one went before.
 *
 * Spaced practice, kept deliberately simple and explainable:
 * - an item answered right first time without a clue moves up a box and comes back after a
 *   longer gap (1 → 2 → 4 → 7 days);
 * - an item that needed a clue, a second try or was answered wrongly comes back the next day,
 *   with a clue offered early (never shown automatically, so results stay honest);
 * - speech-recognition failures, caregiver help, timeouts and interruptions change nothing;
 * - each day counts once per item (several tries on one day do not jump several boxes).
 * Deterministic: the same records on the same day give the same order. Nothing here judges the
 * person; it only decides what to practise.
 */

export const PERSONALISATION_ALGORITHM = 'personal-v1';
/** Days until an item in each box is due again (box 0 = not yet assessed). */
export const BOX_INTERVAL_DAYS = [0, 1, 2, 4, 7] as const;

export type DayResult = 'known' | 'practice' | 'neutral';

export interface ItemHistory {
  key: string;
  timesShown: number;
  lastShownDay: string | null;
  /** Last day with a known/practice result. */
  lastAssessedDay: string | null;
  lastResult: Exclude<DayResult, 'neutral'> | null;
  box: number;
  /** For open conversation questions: whether speech recognition failed or time ran out last time. */
  lastNotUnderstood: boolean;
  /** Ordered day results, for explanation and tests. */
  days: { day: string; result: DayResult }[];
}

export interface HistoryQuery {
  patientId: string;
  timeZone: string;
  activityType: RecordedActivityType;
  /** Maps a recorded content_id to the item it belongs to (e.g. "story-1#0" → "story-1"). Default: itself. */
  keyOf?: (contentId: string) => string;
}

/** The result of one presentation of an item, from its first attempt (and any later tries). */
function presentationResult(attempts: ActivityAttempt[]): { result: DayResult; notUnderstood: boolean } {
  const first = attempts[0];
  if (first.caregiver_assisted) return { result: 'neutral', notUnderstood: false };
  switch (first.outcome) {
    case 'correct':
      return { result: first.hints_used > 0 ? 'practice' : 'known', notUnderstood: false };
    case 'incorrect':
      return { result: 'practice', notUnderstood: false };
    case 'recognition_failed':
    case 'timeout':
      return { result: 'neutral', notUnderstood: true };
    default: // skipped, abandoned, unscorable (open answers)
      return { result: 'neutral', notUnderstood: false };
  }
}

export function buildItemHistory(log: ActivityLog, q: HistoryQuery): Map<string, ItemHistory> {
  const keyOf = q.keyOf ?? ((id: string) => id);
  const sessions = new Map(
    log.sessions
      .filter(s => s.patient_id === q.patientId && s.activity_type === q.activityType && s.end_reason !== 'technical_error')
      .map(s => [s.id, s])
  );

  // Group attempts by presentation (session + item index), once per attempt id.
  const seen = new Set<string>();
  const presentations = new Map<string, ActivityAttempt[]>();
  for (const a of log.attempts) {
    if (!sessions.has(a.session_id) || !a.content_id || seen.has(a.id)) continue;
    seen.add(a.id);
    const k = `${a.session_id}#${a.item_index}`;
    presentations.set(k, [...(presentations.get(k) ?? []), a]);
  }

  // Per item and day: practice if any presentation that day needed practice, else known, else neutral.
  type Day = { result: DayResult; notUnderstood: boolean; at: string };
  const perItem = new Map<string, Map<string, Day>>();
  const shownCount = new Map<string, number>();
  for (const attempts of presentations.values()) {
    attempts.sort((x, y) => x.attempt_no - y.attempt_no);
    const first = attempts[0];
    const key = keyOf(first.content_id!);
    shownCount.set(key, (shownCount.get(key) ?? 0) + 1);
    const day = localDayKey(first.responded_at, q.timeZone);
    const { result, notUnderstood } = presentationResult(attempts);
    const days = perItem.get(key) ?? new Map<string, Day>();
    const prev = days.get(day);
    const merged: DayResult = prev?.result === 'practice' || result === 'practice' ? 'practice' : prev?.result === 'known' || result === 'known' ? 'known' : 'neutral';
    const latest = !prev || first.responded_at >= prev.at;
    days.set(day, { result: merged, notUnderstood: latest ? notUnderstood : prev!.notUnderstood, at: latest ? first.responded_at : prev!.at });
    perItem.set(key, days);
  }

  const out = new Map<string, ItemHistory>();
  for (const [key, days] of perItem) {
    const ordered = [...days.entries()].sort(([a], [b]) => a.localeCompare(b));
    let box = 0;
    let lastAssessedDay: string | null = null;
    let lastResult: ItemHistory['lastResult'] = null;
    for (const [day, d] of ordered) {
      if (d.result === 'practice') box = 1;
      else if (d.result === 'known') box = Math.min(BOX_INTERVAL_DAYS.length - 1, Math.max(box, 1) + 1);
      else continue;
      lastAssessedDay = day;
      lastResult = d.result;
    }
    const last = ordered[ordered.length - 1];
    out.set(key, {
      key,
      timesShown: shownCount.get(key)!,
      lastShownDay: last[0],
      lastAssessedDay,
      lastResult,
      box,
      lastNotUnderstood: last[1].notUnderstood,
      days: ordered.map(([day, d]) => ({ day, result: d.result }))
    });
  }
  return out;
}

function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export type ItemGroup = 'practice' | 'new' | 'review' | 'later' | 'shown_today';

export interface PersonalisedItem {
  id: string;
  group: ItemGroup;
  /** Offer a clue early (the hint button says a clue is ready); the clue itself is never automatic. */
  suggestHint: boolean;
  /** Caregiver-facing reason; never says "wrong". */
  reason: string;
}

export interface OrderOptions {
  today: string;
  /** Items per session; at most half of them (rounded up) are practice items. */
  count: number;
  /** 'easier' when a caregiver note says today is affected: familiar items first, at most one practice item. */
  mode: 'standard' | 'easier';
}

const REASONS: Record<ItemGroup, string> = {
  practice: 'Practising again: needed a clue or a second try last time.',
  new: 'Not practised yet.',
  review: 'A familiar one, due for a gentle review.',
  later: 'Familiar; shown to fill the session.',
  shown_today: 'Already shown today.'
};

/**
 * Orders the available items (already filtered for exclusions and the day's level) for today.
 * Practice items first (capped), then new ones, then due reviews, then other familiar ones, then
 * any practice items over the cap; items already
 * shown today go last so a second round brings something different.
 */
export function personaliseOrder(poolIds: string[], history: Map<string, ItemHistory>, opts: OrderOptions): PersonalisedItem[] {
  const pos = new Map(poolIds.map((id, i) => [id, i]));
  const info = poolIds.map(id => {
    const h = history.get(id);
    const due = h?.lastAssessedDay ? addDays(h.lastAssessedDay, BOX_INTERVAL_DAYS[h.box]) : null;
    let group: ItemGroup;
    if (h?.lastShownDay === opts.today) group = 'shown_today';
    else if (!h || h.lastResult === null) group = 'new';
    else if (h.lastResult === 'practice' && due! <= opts.today) group = 'practice';
    else if (due! <= opts.today) group = 'review';
    else group = 'later';
    return { id, h, due, group };
  });

  const byPool = (a: { id: string }, b: { id: string }) => pos.get(a.id)! - pos.get(b.id)!;
  const oldestFirst = (a: (typeof info)[number], b: (typeof info)[number]) =>
    (a.h?.lastShownDay ?? '').localeCompare(b.h?.lastShownDay ?? '') || byPool(a, b);
  const of = (g: ItemGroup) => info.filter(x => x.group === g);

  const practice = of('practice').sort((a, b) => (a.h!.lastAssessedDay!).localeCompare(b.h!.lastAssessedDay!) || byPool(a, b));
  const fresh = of('new').sort(oldestFirst);
  const review = of('review').sort((a, b) => a.due!.localeCompare(b.due!) || byPool(a, b));
  const later = of('later').sort((a, b) => a.due!.localeCompare(b.due!) || byPool(a, b));
  const today = of('shown_today').sort(byPool);

  const cap = opts.mode === 'easier' ? 1 : Math.max(1, Math.ceil(opts.count / 2));
  const [practiceNow, practiceLater] = [practice.slice(0, cap), practice.slice(cap)];
  const ordered = opts.mode === 'easier'
    ? [...review, ...later.sort((a, b) => b.h!.box - a.h!.box || byPool(a, b)), ...practiceNow, ...fresh, ...practiceLater, ...today]
    : [...practiceNow, ...fresh, ...review, ...later, ...practiceLater, ...today];

  return ordered.map(x => ({ id: x.id, group: x.group, suggestHint: x.group === 'practice', reason: REASONS[x.group] }));
}

/**
 * Open conversation questions have no right answer: rotate them, least recently asked first, and
 * ask later the ones speech recognition did not understand (or that got no answer) last time.
 */
export function rotateQuestions(poolIds: string[], history: Map<string, ItemHistory>, today: string): string[] {
  const pos = new Map(poolIds.map((id, i) => [id, i]));
  const rank = (id: string) => {
    const h = history.get(id);
    return [h?.lastShownDay === today ? 2 : h?.lastNotUnderstood ? 1 : 0, h?.lastShownDay ?? ''] as const;
  };
  return [...poolIds].sort((a, b) => {
    const [ra, da] = rank(a);
    const [rb, db] = rank(b);
    return ra - rb || da.localeCompare(db) || pos.get(a)! - pos.get(b)!;
  });
}

/** One-line caregiver summary of an ordering, e.g. "Practising 1 again, 2 new, 1 review". */
export function summariseOrder(items: PersonalisedItem[]): string {
  const n = (g: ItemGroup) => items.filter(i => i.group === g).length;
  const parts = [
    n('practice') && `practising ${n('practice')} again (a clue is offered early)`,
    n('new') && `${n('new')} new`,
    n('review') && `${n('review')} familiar review${n('review') > 1 ? 's' : ''}`
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : 'familiar items';
}
