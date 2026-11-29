import { z } from 'zod';
import { speechProblems } from '../questions/validate.js';
import { QUESTION_LANGUAGES, QuestionLanguage, TOPIC_KINDS } from '../questions/types.js';
import { PHRASES } from './phrases.js';

/**
 * One spoken turn of the patient conversation (docs/VOICE_CONVERSATION.md).
 * The device records the patient's answer; Gemini hears it and proposes a transcript, a short warm reply
 * and at most one gentle follow-up. Everything SNEHA would say is checked here before it is spoken.
 * Audio is never stored.
 */

export const TURN_PROMPT_VERSION = 'voice-turn-v1';
export const MAX_AUDIO_BASE64 = 2_000_000; // about 1.5 MB of audio (≈ 30 s of Opus)
export const AUDIO_TYPES = ['audio/webm', 'audio/ogg', 'audio/wav', 'audio/mp4', 'audio/mpeg'] as const;

/** Language model interface for voice; implemented on the server (server/llm/gemini.ts). */
export interface VoiceModel {
  readonly listenModelIds: string[];
  readonly ttsModelId: string;
  understand(req: { system: string; audioBase64: string; mimeType: string; timeoutMs: number; temperature?: number }): Promise<{ output: unknown; modelId: string }>;
  speak(req: { text: string; timeoutMs: number }): Promise<{ audioBase64: string; mimeType: string }>;
}

export const AI_VOICE_CONSENT_V1 =
  "I agree that, during SNEHA conversations, this person's spoken answers are sent to Google Gemini through the SNEHA server so SNEHA can understand them and reply, and that SNEHA's questions and replies (which may include names I entered) are spoken by Gemini's voice. Recordings are not stored. The text of the answers is kept so I can read it, and people or places mentioned become suggestions I can confirm. I can withdraw this consent at any time.";

const short = (n: number) => z.string().max(n);

export const VoiceTurnRequestSchema = z.object({
  consent: z.literal(true),
  consent_version: z.literal('v1'),
  audio: z.string().min(100).max(MAX_AUDIO_BASE64).regex(/^[A-Za-z0-9+/=]+$/, 'audio must be base64'),
  mime_type: z.string().max(60).refine(m => AUDIO_TYPES.some(t => m.startsWith(t)), 'unsupported audio type'),
  language: z.enum(QUESTION_LANGUAGES),
  honorific: z.string().min(1).max(60),
  question: z.object({
    text: z.string().min(1).max(400),
    topic: z.object({ kind: z.enum(TOPIC_KINDS), label: short(80), detail: short(160) }).strict().nullable()
  }).strict(),
  previous: z.array(z.object({ speaker: z.enum(['sneha', 'patient']), text: short(400) }).strict()).max(6),
  topics_to_avoid: z.array(short(80)).max(30),
  follow_ups_used: z.number().int().min(0).max(5),
  max_follow_ups: z.number().int().min(0).max(2),
  /** The question's own approved reply, used when the model's reply cannot be spoken. */
  fallback_reply: short(300).optional()
}).strict();
export type VoiceTurnRequest = z.infer<typeof VoiceTurnRequestSchema>;

export const SpeakRequestSchema = z.object({
  text: z.string().trim().min(1).max(400),
  language: z.enum(QUESTION_LANGUAGES)
}).strict();

const MOODS = ['positive', 'neutral', 'sad', 'distressed', 'unclear'] as const;
export type Mood = (typeof MOODS)[number];

/** What the model must return. */
export const ModelTurnSchema = z.object({
  transcript: z.string().max(1500),
  understood: z.boolean(),
  mood: z.enum(MOODS),
  wants_to_stop: z.boolean().default(false),
  reply: z.string().max(300),
  follow_up: z.string().max(300).nullable(),
  mentions: z.array(z.object({ kind: z.enum(['person', 'place', 'food', 'event', 'other']), name: z.string().min(1).max(80), detail: z.string().max(200).optional() })).max(8).default([])
});

const LANGUAGE_NAMES: Record<QuestionLanguage, string> = { en: 'English', hi: 'Hindi (Devanagari script)', as: 'Assamese (Assamese script)', lus: 'Mizo' };

export function buildTurnPrompt(req: VoiceTurnRequest): string {
  const canFollowUp = req.follow_ups_used < req.max_follow_ups;
  return [
    `You are SNEHA, a warm voice companion talking with an older adult in India who may have memory difficulties. Address them as "${req.honorific}".`,
    `The audio is their spoken answer to: "${req.question.text}".`,
    req.question.topic ? `The question is about ${req.question.topic.label} (${req.question.topic.detail}).` : '',
    req.previous.length ? `Earlier in this conversation: ${req.previous.map(p => `${p.speaker === 'sneha' ? 'SNEHA' : 'Patient'}: ${p.text}`).join(' | ')}` : '',
    `Speak ${LANGUAGE_NAMES[req.language]}. Return JSON only.`,
    'Rules:',
    '- "transcript": exactly what they said, in the original language and script. If you cannot make out the words, set "understood": false.',
    '- "reply": ONE short, warm sentence that responds to what they actually said. No question in the reply. Never correct them, never say they are wrong, never insist.',
    canFollowUp
      ? '- "follow_up": one short, gentle, open question that continues their own story (what/how/tell me), or null if they seem tired, sad or want to stop. Never ask if they remember, never ask for dates.'
      : '- "follow_up": null.',
    '- Never mention health, illness, medicine, doctors, hospitals, death or loss. Use only names and facts from the question or from what they said.',
    req.topics_to_avoid.length ? `- Never bring up: ${req.topics_to_avoid.join(', ')}.` : '',
    '- "mood": positive, neutral, sad, distressed or unclear. "wants_to_stop": true if they ask to stop or rest.',
    '- "mentions": people, places, foods or events they named (name as they said it).',
    'Format: {"transcript":"","understood":true,"mood":"neutral","wants_to_stop":false,"reply":"","follow_up":null,"mentions":[{"kind":"person","name":""}]}'
  ].filter(Boolean).join('\n');
}

export interface CheckedTurn {
  transcript: string;
  understood: boolean;
  mood: Mood;
  wantsToStop: boolean;
  /** What SNEHA says next (always safe; a fixed line when the model's reply was not usable). */
  reply: string;
  replySource: 'model' | 'fixed';
  followUp: string | null;
  mentions: { kind: 'person' | 'place' | 'food' | 'event' | 'other'; name: string; detail?: string }[];
  /** Why parts of the model's answer were not used (for the audit and the caregiver view). */
  notes: string[];
}

/**
 * Checks the model's turn. Never throws for content problems: an unusable reply is replaced by a fixed
 * line (the question's own approved reply when given), an unsafe or unwanted follow-up is dropped.
 */
export function checkTurn(raw: unknown, req: Pick<VoiceTurnRequest, 'language' | 'topics_to_avoid' | 'follow_ups_used' | 'max_follow_ups'>, fallbackReply: string): CheckedTurn | { error: string } {
  const parsed = ModelTurnSchema.safeParse(raw);
  if (!parsed.success) return { error: `The model's answer did not match the expected format: ${parsed.error.issues[0]?.message ?? 'invalid'}` };
  const t = parsed.data;
  const ctx = { language: req.language, topicsToAvoid: req.topics_to_avoid };
  const phrases = PHRASES[req.language];
  const notes: string[] = [];

  let reply = t.reply.trim();
  let replySource: CheckedTurn['replySource'] = 'model';
  if (t.mood === 'distressed') {
    reply = phrases.comfort;
    replySource = 'fixed';
    notes.push('patient seemed distressed: comforting fixed reply, no follow-up');
  } else {
    const problems = reply ? speechProblems(reply, ctx) : ['empty reply'];
    if (reply.includes('?')) problems.push('reply asks a question');
    if (problems.length) {
      notes.push(`reply not used: ${problems.join('; ')}`);
      reply = fallbackReply.trim() || phrases.thinking[0];
      replySource = 'fixed';
    }
  }

  let followUp = t.follow_up?.trim() || null;
  if (followUp) {
    const why: string[] = [];
    if (req.follow_ups_used >= req.max_follow_ups) why.push('follow-up limit reached');
    if (!t.understood) why.push('answer not understood');
    if (t.mood === 'distressed' || t.mood === 'sad') why.push(`patient seemed ${t.mood}`);
    if (t.wants_to_stop) why.push('patient wants to stop');
    why.push(...speechProblems(followUp, ctx));
    if ((followUp.match(/\?/g) ?? []).length > 1) why.push('more than one question at once');
    if (why.length) {
      notes.push(`follow-up dropped: ${why.join('; ')}`);
      followUp = null;
    }
  }

  const mentions = t.mentions
    .map(m => ({ ...m, name: m.name.trim() }))
    .filter(m => m.name && speechProblems(`${m.name} ${m.detail ?? ''}`, { ...ctx, language: 'en' }).filter(r => !r.startsWith('not written')).length === 0);

  return { transcript: t.transcript.trim(), understood: t.understood, mood: t.mood, wantsToStop: t.wants_to_stop, reply, replySource, followUp, mentions, notes };
}
