/** A spoken clip of SNEHA's voice, cached on the device. */
export interface VoiceClip {
  key: string; // sha256(language|voice|text)
  language: string;
  text: string;
  blob: Blob;
  mime_type: string;
  created_at: string;
  last_used: string;
}

/**
 * One line of a patient conversation. Text only: audio is never stored. `source` says how the words were
 * captured; patient words from speech are transcriptions and may contain mistakes.
 */
export interface ConversationTurn {
  id: string;
  patient_id: string;
  session_id: string | null;
  /** The question (or follow-up) this belongs to, e.g. "rule:family:f1:as" or "rule:family:f1:as#f1". */
  question_id: string;
  turn_no: number;
  speaker: 'sneha' | 'patient';
  text: string;
  source: 'gemini' | 'browser' | 'tap' | 'app';
  mood: 'positive' | 'neutral' | 'sad' | 'distressed' | 'unclear' | null;
  at: string;
}
