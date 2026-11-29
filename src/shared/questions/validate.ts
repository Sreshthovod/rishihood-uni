import { z } from 'zod';
import { isAvoided } from './context.js';
import { QuestionContext, QuestionLanguage } from './types.js';

/** One generated question. Each is checked on its own, so one bad item does not discard the rest. */
export const GeneratedQuestionSchema = z.object({
  topic_ref: z.string().min(1).max(120),
  text: z.string().min(5).max(200),
  hint: z.string().min(2).max(200),
  reply: z.string().min(2).max(200),
  chips: z.array(z.string().min(1).max(60)).length(3),
  gentle: z.boolean(),
  /** Conversation question (default) or a question for the picture step about the photo of `topic_ref`. */
  use: z.enum(['chat', 'photo']).default('chat')
});
/** What a language model must return: up to 8 conversation questions plus one per photo (at most 12). */
export const GeneratedQuestionsSchema = z.object({ questions: z.array(z.unknown()).max(20) });
export type GeneratedQuestion = z.input<typeof GeneratedQuestionSchema>;

/**
 * Wording a conversation question must not contain. These are conversations, not tests: no quizzing
 * about dates or memory, no health, medicine or death, no clinical words. English patterns plus the
 * most common Hindi and Assamese words (Mizo needs native review; see docs/PERSONAL_QUESTIONS.md).
 */
const BANNED: { pattern: RegExp; reason: string }[] = [
  // Includes Assamese "মনত পৰিছে / মনত আছে / মনত পৰে…" and Mizo "hre reng / hriat reng" (found in a real test: a
  // generated Assamese follow-up asked "does anything come to mind?"). Mizo patterns need native review.
  { pattern: /\b(do|can|could) you (still )?remember\b|\bremember (when|what|who|the)\b|याद है|याद हैं|याद आ|মনত\s?(আছে|পৰ\S*|নাই|ৰাখ\S*)|\bhre\s?reng\b|\bhriat\s?reng\b/i, reason: 'phrased as a memory test' },
  { pattern: /\bwhat (is|was) (the|today'?s) (date|day|year|month)\b|\bwhat (day|year|month) is it\b|\b(quiz|test|score|correct answer)\b/i, reason: 'phrased as a quiz' },
  { pattern: /\b(diagnos\w*|dementia|alzheimer\w*|memory loss|cognitive|impairment|decline)\b/i, reason: 'clinical wording' },
  { pattern: /\b(medicine|medication|tablet|pill|doctor|hospital|illness|sick|pain|surgery)\b|दवा|डॉक्टर|अस्पताल|ঔষধ|ডাক্তৰ|হাস্পতাল/i, reason: 'health or medicine' },
  { pattern: /\b(died|death|dead|passed away|funeral|grave)\b|मृत्यु|मौत|মৃত্যু/i, reason: 'death or loss' }
];

const SCRIPT: Record<QuestionLanguage, RegExp | null> = {
  hi: /[ऀ-ॿ]/,
  as: /[ঀ-৿]/,
  en: null,
  lus: null
};

/**
 * Problems with any text SNEHA would say (questions, replies, follow-ups): banned wording, topics to
 * avoid, and the wrong script for Hindi or Assamese. Shared by question suggestions and the voice conversation.
 */
export function speechProblems(text: string, ctx: { language: QuestionLanguage; topicsToAvoid: string[] }): string[] {
  const reasons: string[] = [];
  if (isAvoided(text, ctx.topicsToAvoid)) reasons.push('touches a topic to avoid');
  for (const b of BANNED) if (b.pattern.test(text)) reasons.push(b.reason);
  const script = SCRIPT[ctx.language];
  if (script && !script.test(text)) reasons.push(`not written in the patient's language (${ctx.language})`);
  if (!script && /[\u0900-\u0DFF]/.test(text)) reasons.push(`not written in the patient's language (${ctx.language})`);
  return [...new Set(reasons)];
}

export interface CheckedQuestion extends GeneratedQuestion {
  kind: QuestionContext['topics'][number]['kind'];
  use: 'chat' | 'photo';
}

/**
 * Checks one question against the context; returns the reasons it cannot be used.
 * Owner decision (2026-10-24): Gemini's questions are not filtered for wording, topics to avoid,
 * script, gentleness or "one question at a time"; they go to the patient as written. Only what the app
 * needs to place a question remains: it must be about one of the topics given (and a picture question
 * about one of the photos given). The voice conversation's spoken replies keep speechProblems above.
 */
export function questionProblems(q: GeneratedQuestion, ctx: QuestionContext): string[] {
  const reasons: string[] = [];
  if (!ctx.topics.some(t => t.ref === q.topic_ref)) reasons.push('not about anything the caregiver entered');
  if (q.use === 'photo' && !(ctx.photos ?? []).some(p => p.ref === q.topic_ref)) reasons.push('not about one of the photos');
  return reasons;
}

/** Validates a model's raw output. Never throws; unusable output gives an error message. */
export function checkGenerated(raw: unknown, ctx: QuestionContext):
  { accepted: CheckedQuestion[]; rejected: { text: string; reasons: string[] }[] } | { error: string } {
  const parsed = GeneratedQuestionsSchema.safeParse(raw);
  if (!parsed.success) return { error: `The suggestions did not match the expected format: ${parsed.error.issues[0]?.message ?? 'invalid'}` };
  const accepted: CheckedQuestion[] = [];
  const rejected: { text: string; reasons: string[] }[] = [];
  const seen = new Set<string>();
  for (const item of parsed.data.questions) {
    const one = GeneratedQuestionSchema.safeParse(item);
    if (!one.success) {
      const text = typeof (item as { text?: unknown })?.text === 'string' ? (item as { text: string }).text : '(no text)';
      rejected.push({ text, reasons: ['missing, empty or too long fields'] });
      continue;
    }
    const q = one.data;
    const reasons = questionProblems(q, ctx);
    const key = q.text.trim().toLowerCase();
    if (seen.has(key)) reasons.push('duplicate');
    seen.add(key);
    if (reasons.length) rejected.push({ text: q.text, reasons });
    else accepted.push({ ...q, text: q.text.trim(), use: q.use, kind: ctx.topics.find(t => t.ref === q.topic_ref)!.kind });
  }
  return { accepted, rejected };
}
