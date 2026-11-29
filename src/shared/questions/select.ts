import type { ItemHistory } from '../../domain/itemHistory.js';
import { PersonalQuestion, QuestionContext, questionUse } from './types.js';

export interface ChosenQuestion {
  question: PersonalQuestion;
  reason: string;
}

/**
 * Today's personal questions (after the warm opener), deterministic:
 * 1. up to two (one on a harder day) about something the patient is practising in any activity
 *    (a photo, a routine step, an object or a story that needed a clue or was answered wrongly);
 * 2. then new Gemini questions not asked yet (newest first), so freshly made questions are used today;
 * 3. then topics least recently asked (never asked first), approved AI questions before rule-based ones;
 * questions not understood or unanswered last time, and anything asked today, go last;
 * on a harder day only gentle questions; one question per topic; built-in questions fill any gap.
 */
export function chooseTodayQuestions(input: {
  candidates: PersonalQuestion[];
  builtins: PersonalQuestion[];
  history: Map<string, ItemHistory>;
  ctx: QuestionContext;
  today: string;
  count: number;
}): ChosenQuestion[] {
  const { ctx, history, today } = input;
  const usable = input.candidates.filter(q =>
    q.status === 'approved' && questionUse(q) === 'chat' && q.language === ctx.language && ctx.topics.some(t => t.ref === q.topic.ref) && (!ctx.easierDay || q.gentle));

  // When each topic was last asked about (by any question on that topic)
  const refOf = new Map([...input.candidates, ...input.builtins].map(q => [q.id, q.topic.ref]));
  const topicLast = new Map<string, string>();
  for (const [id, h] of history) {
    const ref = refOf.get(id);
    if (ref && h.lastShownDay && (topicLast.get(ref) ?? '') < h.lastShownDay) topicLast.set(ref, h.lastShownDay);
  }
  const askedToday = (q: PersonalQuestion) => history.get(q.id)?.lastShownDay === today || topicLast.get(q.topic.ref) === today;
  const notUnderstood = (q: PersonalQuestion) => history.get(q.id)?.lastNotUnderstood === true || ctx.notUnderstoodRefs.includes(q.topic.ref);

  // A Gemini question that has never been asked: used before older questions, newest first
  const fresh = (q: PersonalQuestion) => q.source === 'ai' && !history.has(q.id);
  const rank = (q: PersonalQuestion) => [
    fresh(q) ? 0 : askedToday(q) ? 3 : notUnderstood(q) ? 2 : 1,
    fresh(q) ? -(Date.parse(q.created_at) || 0) : 0,
    topicLast.get(q.topic.ref) ?? '',
    q.source === 'ai' ? 0 : 1,
    q.id
  ] as const;
  const byRank = (a: PersonalQuestion, b: PersonalQuestion) => {
    const [ra, rb] = [rank(a), rank(b)];
    for (let i = 0; i < ra.length; i++) {
      if (ra[i] < rb[i]) return -1;
      if (ra[i] > rb[i]) return 1;
    }
    return 0;
  };

  const chosen: ChosenQuestion[] = [];
  const usedTopics = new Set<string>();
  const take = (q: PersonalQuestion, reason: string) => { chosen.push({ question: q, reason }); usedTopics.add(q.topic.ref); };

  // Practice topics in the order given (most recently practised first); one question per topic.
  const practiceLimit = ctx.easierDay ? 1 : 2;
  for (const ref of ctx.practiceRefs) {
    if (chosen.length >= Math.min(practiceLimit, input.count)) break;
    const q = usable.filter(x => x.topic.ref === ref && (fresh(x) || !askedToday(x))).sort(byRank)[0];
    if (q) take(q, `Something the patient is practising${ctx.practiceNotes?.find(n => n.ref === ref) ? ` (${ctx.practiceNotes.find(n => n.ref === ref)!.note})` : ''}; a relaxed chat about it helps.`);
  }

  for (const q of [...usable].sort(byRank)) {
    if (chosen.length >= input.count) break;
    if (usedTopics.has(q.topic.ref)) continue;
    const last = topicLast.get(q.topic.ref);
    take(q, fresh(q) ? 'New question from Gemini.' : askedToday(q) ? 'Asked already today.' : notUnderstood(q) ? 'Trying again; it was not understood last time.' :
      last ? `Not talked about since ${last}.` : 'A topic not talked about yet.');
  }

  // Built-in questions only when there is not enough personal information yet
  const builtins = [...input.builtins].sort(byRank);
  for (const q of builtins) {
    if (chosen.length >= input.count) break;
    if (usedTopics.has(q.topic.ref)) continue;
    take(q, 'A general question (add family, places and interests in Caregiver Setup for personal ones).');
  }
  return chosen;
}
