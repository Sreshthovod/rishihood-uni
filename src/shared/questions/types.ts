/**
 * Personal conversation questions (docs/PERSONAL_QUESTIONS.md).
 * Three sources: approved AI suggestions, rule-based questions built on the device from the
 * caregiver's entries, and the built-in questions. Only approved AI questions are ever asked.
 */

export const QUESTION_LANGUAGES = ['en', 'hi', 'as', 'lus'] as const;
export type QuestionLanguage = (typeof QUESTION_LANGUAGES)[number];

export const TOPIC_KINDS = ['family', 'place', 'festival', 'food', 'music', 'hobby', 'memory', 'routine', 'work', 'object', 'story'] as const;
export type TopicKind = (typeof TOPIC_KINDS)[number];

/** Something the caregiver entered that a question can be about. `ref` is stable, e.g. "family:<id>". */
export interface Topic {
  ref: string;
  kind: TopicKind;
  /** Name or title as the caregiver wrote it, e.g. "Rina" or "Bihu". */
  label: string;
  /** Short context, e.g. "daughter" or the memory's description (first 160 characters). */
  detail: string;
}

export interface QuestionContext {
  language: QuestionLanguage;
  /** How the patient is addressed, e.g. "Aita". */
  honorific: string;
  topics: Topic[];
  topicsToAvoid: string[];
  /** Topic refs linked to items the patient is practising (e.g. a photo that needed a clue). */
  practiceRefs: string[];
  /** Topic refs asked recently (most recent first), to avoid repetition. */
  recentRefs: string[];
  /** Topic refs whose question was not understood or got no answer last time. */
  notUnderstoodRefs: string[];
  /** A caregiver note says today is affected: gentle, open questions only. */
  easierDay: boolean;
  /** Why each practice topic is being practised, from counts only (e.g. "Photo Recall: needed help 2 of last 3 times"). */
  practiceNotes?: { ref: string; note: string }[];
  /** Photos for the session's picture step: a topic ref and the caregiver's words about the moment (never the photo). */
  photos?: { ref: string; about: string }[];
}

export type QuestionSource = 'ai' | 'rule' | 'builtin';
export type QuestionStatus = 'suggested' | 'approved' | 'rejected' | 'retired';

export interface PersonalQuestion {
  id: string;
  patient_id: string;
  source: QuestionSource;
  status: QuestionStatus;
  language: QuestionLanguage;
  text: string;
  hint: string;
  /** Gentle acknowledgement spoken after any answer. */
  reply: string;
  /** Three sample answers the patient can tap. */
  chips: string[];
  topic: { kind: TopicKind; ref: string };
  /** Open and easy (suitable on a harder day). */
  gentle: boolean;
  model_id: string | null;
  prompt_version: string | null;
  created_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  /** Validation notes kept with a suggestion (e.g. why it was rejected). */
  notes: string[];
  /** Where it is asked: the conversation (default) or the picture step, about the photo of `topic.ref`. */
  use?: QuestionUse;
}

export type QuestionUse = 'chat' | 'photo';
export const questionUse = (q: Pick<PersonalQuestion, 'use'>): QuestionUse => q.use ?? 'chat';

/** Marks automatic Gemini questions: saved without caregiver review and asked as written (validate.ts only checks the topic exists). */
export const AUTOMATIC_REVIEWER = 'automatic-checks';

/** Consent to send caregiver-entered details to the language model, per patient. */
export const AI_QUESTION_CONSENT_V1 =
  'I agree that SNEHA may send the details I entered about this person (names, relationships, places, interests, festivals, food, music, routines and confirmed memories, plus a summary of recent activity results) to Google Gemini through the SNEHA server, to suggest conversation questions. Notes, photos and recordings are not sent. I will review every suggestion before it is used, and I can withdraw this consent at any time.';

/**
 * Consent v3 (2026-10-24): Gemini's questions are asked automatically and as written; SNEHA no longer
 * filters their wording. A caregiver who agreed to v1 or v2 (which promised review or safety checks) is
 * asked once to agree to this.
 */
export const AI_QUESTION_CONSENT_V3 =
  'I agree that SNEHA may send the details I entered about this person (names, relationships, places, interests, festivals, food, music, routines, confirmed memories and what I wrote about their photos, plus a summary of recent activity results such as "needed help 2 of last 3 times") to Google Gemini through the SNEHA server, to create conversation and picture questions. Gemini\'s questions are asked automatically, as Gemini writes them, without my review and without SNEHA filtering their wording; I can see every question asked and stop any of them, and I can withdraw this consent at any time. Photos, notes and recordings are not sent.';
