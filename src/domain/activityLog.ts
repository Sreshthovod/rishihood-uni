import { CognitiveActivityType } from '../types/sneha.js';

/**
 * Raw, append-only activity records ("measured" data).
 * These are the only inputs to report calculations in src/domain/metrics.ts.
 */

export type SessionEndReason = 'completed' | 'abandoned' | 'timeout' | 'interrupted' | 'technical_error';

/** The five games plus the guided conversation session. */
export type RecordedActivityType = CognitiveActivityType | 'conversation';

export interface ActivitySession {
  id: string;
  patient_id: string;
  activity_type: RecordedActivityType;
  /** Version of the activity definition (domain/activityLibrary.ts). Older records: 1. */
  activity_version?: number;
  /** Why an interrupted/technical session ended, e.g. "app_closed". */
  end_detail?: string | null;
  difficulty: number; // level when the session started; items carry their own level
  language: string;
  started_at: string; // ISO 8601
  ended_at: string | null;
  end_reason: SessionEndReason | null; // null = session not closed
}

/**
 * correct / incorrect: an objectively scorable answer.
 * unscorable: the patient answered, but the question has no single right answer (e.g. open conversation).
 * recognition_failed: speech recognition could not understand; never treated as a wrong answer.
 * skipped / timeout: no answer. abandoned: on screen when the patient left without answering.
 */
export type AttemptOutcome = 'correct' | 'incorrect' | 'unscorable' | 'recognition_failed' | 'skipped' | 'timeout' | 'abandoned';

export interface ActivityAttempt {
  id: string;
  session_id: string;
  patient_id: string;
  item_index: number; // which question/item within the session
  attempt_no: number; // 1 = first try at this item
  content_id: string | null;
  /** Version of the content item shown (e.g. "v1"), so history stays interpretable. */
  content_version?: string | null;
  difficulty: number; // level at which this item was presented
  outcome: AttemptOutcome;
  response_ms: number | null; // null for skipped/timeout/abandoned
  hints_used: number;
  input_mode: 'tap' | 'voice';
  asr_confidence: number | null; // speech-recognition confidence for voice input
  /** A caregiver helped with this answer; excluded from accuracy. */
  caregiver_assisted?: boolean;
  /** The device was offline when this was recorded (it syncs later). */
  was_offline?: boolean;
  responded_at: string; // ISO 8601
}

export interface ActivityLog {
  sessions: ActivitySession[];
  attempts: ActivityAttempt[];
}

export const EMPTY_ACTIVITY_LOG: ActivityLog = { sessions: [], attempts: [] };
