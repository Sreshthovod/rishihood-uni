import { randomUUID } from 'node:crypto';
import type { PatientProfileData } from '../../src/shared/schemas.js';
import type { AttemptRecord, MemoryRecord, ObservationRecord, SessionRecord } from '../ports.js';

/**
 * Synthetic test data only. Names and details are fictional and must never be replaced
 * with real patient information.
 */

export const syntheticProfile = (over: Partial<PatientProfileData> = {}): PatientProfileData => ({
  name: 'Synthetic Patient',
  honorific: '',
  age: 70,
  gender: '',
  primaryLanguage: 'as',
  hometown: '',
  pastProfession: '',
  interests: [],
  favoriteMusic: [],
  favoriteFood: [],
  favoriteFestivals: [],
  nostalgicMemories: [],
  familyMembers: [],
  routine: [],
  fontSizePreference: 'large',
  highContrastMode: false,
  voiceSpeed: 0.95,
  ...over
});

export const makeSession = (patientId: string, over: Partial<SessionRecord> = {}): SessionRecord => ({
  id: randomUUID(),
  patient_id: patientId,
  activity_type: 'photo_recall',
  difficulty: 1,
  language: 'as',
  started_at: '2026-10-22T04:00:00.000Z',
  ended_at: null,
  end_reason: null,
  ...over
});

export const makeAttempt = (session: SessionRecord, over: Partial<AttemptRecord> = {}): AttemptRecord => ({
  id: randomUUID(),
  session_id: session.id,
  patient_id: session.patient_id,
  item_index: 0,
  attempt_no: 1,
  content_id: 'synthetic-item',
  difficulty: session.difficulty,
  outcome: 'correct',
  response_ms: 2000,
  hints_used: 0,
  input_mode: 'tap',
  asr_confidence: null,
  responded_at: '2026-10-22T04:00:05.000Z',
  ...over
});

export const makeObservation = (patientId: string, over: Partial<ObservationRecord> = {}): ObservationRecord => ({
  id: randomUUID(),
  patient_id: patientId,
  observed_at: '2026-10-21T22:00:00.000Z',
  category: 'sleep',
  severity: 2,
  note: 'Synthetic note: woke several times.',
  source: 'typed',
  kind: 'original',
  supersedes_id: null,
  ...over
});

export const makeMemory = (patientId: string, over: Partial<MemoryRecord> = {}): MemoryRecord => ({
  id: randomUUID(),
  patient_id: patientId,
  type: 'place',
  title: 'Synthetic tea garden',
  description: 'Fictional example memory.',
  tags: ['garden'],
  language: 'as',
  media_id: null,
  person_name: null,
  relationship: null,
  event_date: null,
  source: 'caregiver',
  confirmation_state: 'caregiver_confirmed',
  excluded: false,
  exclusion_reason: null,
  review_due: null,
  deleted_at: null,
  ...over
});
