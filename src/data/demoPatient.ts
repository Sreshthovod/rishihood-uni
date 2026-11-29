/**
 * Explicitly requested SYNTHETIC demo patient. Every record is fictional and the
 * profile carries `isDemo: true`, so screens and reports can label it.
 * Nothing here is used unless the caregiver chooses "Load synthetic demo patient".
 */
import { CognitiveActivityType, PatientProfile } from '../types/sneha';
import { ActivityAttempt, ActivityLog, ActivitySession } from '../domain/activityLog';
import {
  INITIAL_PROFILE,
  INITIAL_CAREGIVER_PROFILE,
  INITIAL_MEMORIES,
  INITIAL_INDEPENDENT_REMINDERS,
  INITIAL_CONTEXTUAL_INTERACTIONS
} from './initialMockData';
import { DEFAULT_MEMORIES } from '../services/workflowService';
import { MemoryRecord, MemoryType } from '../domain/memoryBank';

export const DEMO_PATIENT_ID = 'demo-patient-001';

const DEMO_ACTIVITIES: CognitiveActivityType[] = [
  'photo_recall',
  'story_recall',
  'routine_recall',
  'object_recognition',
  'pattern_sequence'
];

/**
 * Deterministic synthetic history: one session every other day for 42 days
 * before `now`, rotating through the five activities, five items per session.
 * Outcomes follow a fixed arithmetic pattern (no randomness), so the demo
 * looks the same on every load.
 */
export function buildDemoActivityLog(now: Date): ActivityLog {
  const sessions: ActivitySession[] = [];
  const attempts: ActivityAttempt[] = [];
  const DAY = 24 * 60 * 60 * 1000;

  for (let day = 42, n = 0; day >= 1; day -= 2, n++) {
    const start = new Date(now.getTime() - day * DAY);
    start.setUTCHours(4, 30, 0, 0); // 10:00 IST
    const session: ActivitySession = {
      id: `demo-s-${n}`,
      patient_id: DEMO_PATIENT_ID,
      activity_type: DEMO_ACTIVITIES[n % DEMO_ACTIVITIES.length],
      difficulty: 1,
      language: 'as',
      started_at: start.toISOString(),
      ended_at: new Date(start.getTime() + 6 * 60 * 1000).toISOString(),
      end_reason: n % 7 === 6 ? 'abandoned' : 'completed'
    };
    sessions.push(session);

    for (let item = 0; item < 5; item++) {
      const at = (offsetMs: number) => new Date(start.getTime() + item * 60_000 + offsetMs).toISOString();
      const base = {
        session_id: session.id,
        patient_id: DEMO_PATIENT_ID,
        item_index: item,
        content_id: null,
        difficulty: session.difficulty,
        input_mode: 'tap' as const,
        asr_confidence: null
      };
      const responseMs = 1800 + ((n * 7 + item * 13) % 40) * 110;

      if ((n + item) % 9 === 4) {
        attempts.push({ ...base, id: `demo-a-${n}-${item}-1`, attempt_no: 1, outcome: 'skipped', response_ms: null, hints_used: 0, responded_at: at(responseMs) });
      } else if ((n * 3 + item) % 4 === 0) {
        attempts.push({ ...base, id: `demo-a-${n}-${item}-1`, attempt_no: 1, outcome: 'incorrect', response_ms: responseMs, hints_used: 0, responded_at: at(responseMs) });
        attempts.push({ ...base, id: `demo-a-${n}-${item}-2`, attempt_no: 2, outcome: 'correct', response_ms: responseMs + 1500, hints_used: 1, responded_at: at(2 * responseMs + 1500) });
      } else {
        attempts.push({ ...base, id: `demo-a-${n}-${item}-1`, attempt_no: 1, outcome: 'correct', response_ms: responseMs, hints_used: 0, responded_at: at(responseMs) });
      }
    }
  }

  return { sessions, attempts };
}

const DEMO_CATEGORY_TYPE: Record<string, MemoryType> = {
  family: 'person', favourite_place: 'place', festival: 'event', food: 'food', music: 'music', routine: 'routine',
  nostalgia: 'story', person: 'person', place: 'place', event: 'event'
};

/** The demo's memories as confirmed Memory Bank records. No photos: the demo has none of its own. */
function demoMemoryRecords(now: Date): MemoryRecord[] {
  const at = now.toISOString();
  const sources = [
    ...DEFAULT_MEMORIES.map(m => ({ id: m.memory_id, title: m.title, description: m.description, category: m.category, tags: m.tags, person: m.person_name, rel: m.relationship })),
    ...INITIAL_MEMORIES.map(m => ({ id: m.id, title: m.title, description: m.description, category: m.type, tags: m.tags, person: undefined, rel: undefined }))
  ];
  return sources.map(m => ({
    id: `demo-${m.id}`, patient_id: DEMO_PATIENT_ID, type: DEMO_CATEGORY_TYPE[m.category] ?? 'other',
    title: m.title, description: m.description, tags: m.tags, language: 'as', media_id: null,
    person_name: m.person ?? null, relationship: m.rel ?? null, event_date: null,
    source: 'caregiver', confirmation_state: 'caregiver_confirmed', excluded: false, exclusion_reason: null,
    review_due: null, created_by: 'Synthetic demo', created_at: at, updated_at: at,
    state_changed_by: 'Synthetic demo', state_changed_at: at, version: 1, deleted_at: null
  }));
}

export function buildDemoPatient(now: Date = new Date()) {
  const profile: PatientProfile = { ...INITIAL_PROFILE, id: DEMO_PATIENT_ID, isDemo: true };
  return {
    profile,
    caregiverProfile: { ...INITIAL_CAREGIVER_PROFILE },
    memories: INITIAL_MEMORIES,
    reminders: INITIAL_INDEPENDENT_REMINDERS,
    contextualInteractions: INITIAL_CONTEXTUAL_INTERACTIONS,
    personalMemories: DEFAULT_MEMORIES.map(m => ({ ...m, patient_id: DEMO_PATIENT_ID })),
    memoryRecords: demoMemoryRecords(now),
    activityLog: buildDemoActivityLog(now)
  };
}

/**
 * Installs from before the demo/real split were seeded with this synthetic profile
 * by default. Treat an untouched copy of it as demo data rather than a real patient.
 */
export function isLegacySeedProfile(p: PatientProfile): boolean {
  return p.id === INITIAL_PROFILE.id && p.name === INITIAL_PROFILE.name;
}

/** Ids of the fabricated metrics older versions seeded into `sneha_app_metrics`. */
export const LEGACY_SEED_METRIC_IDS = new Set(['met-01', 'met-02', 'met-03', 'met-04', 'met-05']);
