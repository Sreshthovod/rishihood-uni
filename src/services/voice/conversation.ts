import type { CheckedTurn } from '../../shared/voice/turn';
import type { Phrases } from '../../shared/voice/phrases';

/**
 * What happens after each answer in the voice conversation — a pure function, so the rules are tested
 * apart from the screen. Per question: one main item, then at most `maxFollowUps` follow-ups (each its own
 * recorded item). Not understood: ask once more, then offer the on-screen answers. Never scored as wrong.
 */

export interface QuestionState {
  questionId: string;
  /** 0 for the question itself, n for the n-th follow-up. */
  followUpsUsed: number;
  maxFollowUps: number;
  /** "Could you say that again?" already used for the current item. */
  retried: boolean;
}

export type Step =
  | { type: 'record'; outcome: 'unscorable' | 'recognition_failed' | 'timeout' }
  | { type: 'say'; text: string }
  | { type: 'present_follow_up'; itemId: string; text: string }
  | { type: 'listen' }
  | { type: 'offer_taps' }
  | { type: 'next_question' }
  | { type: 'end_conversation' }
  | { type: 'suggest_memories' };

export const startQuestion = (questionId: string, easierDay: boolean): QuestionState =>
  ({ questionId, followUpsUsed: 0, maxFollowUps: easierDay ? 1 : 2, retried: false });

export const itemId = (q: QuestionState) => (q.followUpsUsed === 0 ? q.questionId : `${q.questionId}#f${q.followUpsUsed}`);

export function afterAnswer(q: QuestionState, turn: CheckedTurn, phrases: Phrases): { state: QuestionState; steps: Step[] } {
  if (!turn.understood) {
    if (!q.retried) return { state: { ...q, retried: true }, steps: [{ type: 'record', outcome: 'recognition_failed' }, { type: 'say', text: phrases.sayAgain }, { type: 'listen' }] };
    return { state: q, steps: [{ type: 'record', outcome: 'recognition_failed' }, { type: 'say', text: phrases.noAnswer }, { type: 'offer_taps' }] };
  }
  const steps: Step[] = [{ type: 'record', outcome: 'unscorable' }, { type: 'say', text: turn.reply }];
  if (turn.mentions.length) steps.push({ type: 'suggest_memories' });
  if (turn.wantsToStop) return { state: q, steps: [...steps, { type: 'say', text: phrases.moveOn }, { type: 'end_conversation' }] };
  if (turn.followUp && q.followUpsUsed < q.maxFollowUps) {
    const next = { ...q, followUpsUsed: q.followUpsUsed + 1, retried: false };
    return { state: next, steps: [...steps, { type: 'present_follow_up', itemId: itemId(next), text: turn.followUp }, { type: 'listen' }] };
  }
  return { state: q, steps: [...steps, { type: 'next_question' }] };
}

/** Nothing heard: one gentle prompt, then the existing timeout path. */
export function afterSilence(q: QuestionState, phrases: Phrases): { state: QuestionState; steps: Step[] } {
  if (!q.retried) return { state: { ...q, retried: true }, steps: [{ type: 'say', text: phrases.noAnswer }, { type: 'listen' }] };
  return { state: q, steps: [{ type: 'record', outcome: 'timeout' }, { type: q.followUpsUsed > 0 ? 'next_question' : 'offer_taps' }] };
}
