import { CognitiveActivityType, SupportedLanguage } from './sneha';

/**
 * Enhanced memory bank item with media type, context, and recall cues.
 */
export interface PersonalMemory {
  memory_id: string;
  patient_id: string;
  media_type: 'photo' | 'video' | 'audio' | 'text';
  title: string;
  category: 'favourite_place' | 'family' | 'festival' | 'food' | 'music' | 'routine' | 'nostalgia' | 'hobby' | string;
  media_url?: string;
  description: string;
  person_name?: string;
  relationship?: string;
  tags: string[];
  created_at: string;
}

/**
 * Temporary session context extracted from conversation or time-of-day.
 */
export interface SessionContext {
  context_id: string;
  context_type: 'interest' | 'place' | 'festival' | 'family' | 'routine' | 'food';
  context_value: string;
  detected_from_utterance: string;
  timestamp: string;
  associated_memory_id?: string;
}

/**
 * Structured activity attempt result for Module 4 & 5.
 */
export interface ActivityResult {
  activity_id: string;
  patient_id: string;
  session_id: string;
  activity_type: CognitiveActivityType;
  content_ids: string[];
  context_used?: string;
  difficulty: number; // 1 (Easy), 2 (Medium), 3 (Hard)
  question_number?: number;
  response?: string;
  correct?: boolean;
  accuracy: number; // 0 - 100%
  response_time: number; // in milliseconds
  attempts: number;
  hints_used: number;
  completion: 'completed' | 'abandoned' | 'partial' | 'timeout';
  engagement_signal: 'high' | 'moderate' | 'hesitant' | 'fatigued' | 'low';
  timestamp: string;
}

/**
 * Day-level session summary for tracking progression across Day 1, Day 2, Day 3.
 */
export interface SessionSummary {
  session_id: string;
  patient_id: string;
  demo_day: 1 | 2 | 3;
  date: string;
  activities_completed: CognitiveActivityType[];
  average_accuracy: number; // 0 - 100%
  average_response_time: number; // in ms
  completion_rate: number; // 0 - 100%
  engagement_score: number; // 0 - 100% (transparent rule-based calculation)
  difficulty_reached: number;
  caregiver_notes?: string;
  timestamp: string;
}

/**
 * Caregiver qualitative feedback / "Tell SNEHA" note.
 */
export interface CaregiverObservation {
  observation_id: string;
  patient_id: string;
  caregiver_id: string;
  demo_day?: 1 | 2 | 3;
  category: 'fatigue' | 'mood' | 'routine' | 'medication' | 'sleep' | 'environment' | 'general' | 'family_visit' | 'discomfort_illness' | 'event';
  note: string;
  verified_by_caregiver?: boolean;
  timestamp: string; // display text (older notes have only this)
  /** ISO time the note was recorded; notes without it are not used for planning. */
  observed_at?: string;
  /** Caregiver's answer to "effect on today's activities": 0 none, 1 a little, 2 a lot, null not sure. */
  effect?: 0 | 1 | 2 | null;
}

/**
 * Continuous personalization preference model updated after each session.
 */
export interface PersonalizationProfile {
  patient_id: string;
  updated_at: string;
  activity_weights: Record<CognitiveActivityType, number>; // e.g. photo_recall: 0.85
  preferred_topics: string[];
  suggested_next_activity: CognitiveActivityType;
  reasoning: string;
}

/**
 * Active request from SNEHA to Caregiver for missing/useful memory content.
 */
export interface SnehaCaregiverRequest {
  request_id: string;
  patient_id: string;
  message: string;
  category: 'photo' | 'video' | 'memory';
  trigger_reason: string;
  resolved: boolean;
  timestamp: string;
}
