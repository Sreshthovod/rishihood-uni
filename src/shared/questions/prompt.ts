import { QuestionContext } from './types.js';

export const QUESTION_PROMPT_VERSION = 'questions-v2';

const LANGUAGE_NAMES = { en: 'English', hi: 'Hindi (Devanagari script)', as: 'Assamese (Assamese script)', lus: 'Mizo' } as const;

/**
 * Prompt for conversation and picture questions. The caregiver consented to sending these details
 * (AI_QUESTION_CONSENT_V1/V2/V3); nothing else about the person is included: no photos, notes or ids of
 * records beyond the topic refs, and results only as counts ("practise_why").
 */
export function buildQuestionPrompt(ctx: QuestionContext, count: number) {
  const photos = ctx.photos ?? [];
  const system = [
    'You write warm, simple conversation questions for an older adult with memory difficulties, used by a voice companion called SNEHA in India.',
    `Write ${count} conversation questions in ${LANGUAGE_NAMES[ctx.language]}. Address the person as "${ctx.honorific}".`,
    'Rules:',
    '- Each question is about exactly one of the given topics; put its "ref" in "topic_ref". Use names exactly as given.',
    '- One short, open, friendly question at a time (under 25 words), starting with what, how, which or "tell me". Not a yes/no question. Invite sharing; never test.',
    '- Use only the facts given in "about". Do not add places, people, foods, objects or events that are not given.',
    '- Never ask whether they remember something, never ask for dates, never quiz, never correct.',
    '- Never mention health, illness, medicine, doctors, hospitals, death or loss, and never use clinical words.',
    `- Never touch these topics: ${ctx.topicsToAvoid.length ? ctx.topicsToAvoid.join(', ') : '(none listed)'}.`,
    '- "hint": a gentle prompt that helps them start talking (not the answer). "reply": a warm one-sentence acknowledgement that fits any answer.',
    '- "chips": three very short example answers the person could tap.',
    '- "gentle": true if the question is easy and open (food, music, festivals, a happy place).',
    ctx.easierDay ? '- Today is a harder day: every question must be gentle.' : '- Prefer topics in "practise", then topics not in "recent".',
    '- "practise" lists things the person found hard in activities ("practise_why" says why, as counts). Ask a relaxed, everyday question that brings the topic up naturally, e.g. a missed routine step "morning tea" becomes "How do you like your morning tea?". Never mention the activity, never say they got something wrong, never test.',
    '- Conversation questions have "use":"chat".',
    photos.length
      ? `- Also write exactly one picture question for each item in "photos" ("use":"photo", "topic_ref" = the photo's ref). It is shown with that photo. Ask about the moment described in "about": what they did, who was there, how it felt (e.g. "about": "Morning tea in the garden with Rina" becomes "What did you and Rina do in the garden that morning?"). Use only what "about" says.`
      : '- There are no photos: write no picture questions.',
    'Return JSON only: {"questions":[{"use":"chat","topic_ref":"...","text":"...","hint":"...","reply":"...","chips":["...","...","..."],"gentle":true}]}'
  ].join('\n');
  const user = JSON.stringify({
    topics: ctx.topics.map(t => ({ ref: t.ref, kind: t.kind, name: t.label, about: t.detail })),
    practise: ctx.practiceRefs,
    practise_why: ctx.practiceNotes ?? [],
    recent: ctx.recentRefs,
    not_understood_last_time: ctx.notUnderstoodRefs,
    photos
  });
  return { system, user };
}
