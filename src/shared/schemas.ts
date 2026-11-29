import { z } from 'zod';

/**
 * Validation shared by the browser and the /api functions.
 * Self-contained (no imports from client code) so the server bundle stays small.
 */

export const ACTIVITY_TYPES = ['conversation', 'photo_recall', 'object_recognition', 'pattern_sequence', 'story_recall', 'routine_recall'] as const;
export const CARE_ROLES = ['owner', 'caregiver', 'clinician_viewer'] as const;
export type CareRole = (typeof CARE_ROLES)[number];

const uuid = z.string().uuid();
const isoDate = z.string().datetime({ offset: true });
const calendarDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

/** IANA time zone such as "Asia/Kolkata". */
export const TimeZoneSchema = z.string().min(1).max(64).refine(tz => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}, 'Unknown time zone');
const shortText = z.string().max(200);

/** Media is uploaded separately (later phase); profiles may only reference http(s) or app-relative URLs. */
const mediaUrl = z.string().max(2048).refine(
  v => v === '' || v.startsWith('https://') || v.startsWith('http://') || v.startsWith('/'),
  'Embedded (data:) images cannot be stored in the profile; upload them as media instead'
);

export const ActivitySessionSchema = z.object({
  id: uuid,
  patient_id: uuid,
  activity_type: z.enum(ACTIVITY_TYPES),
  activity_version: z.number().int().min(1).optional(),
  difficulty: z.number().int().min(1).max(5),
  language: z.string().min(2).max(10),
  started_at: isoDate,
  ended_at: isoDate.nullable(),
  end_reason: z.enum(['completed', 'abandoned', 'timeout', 'interrupted', 'technical_error']).nullable(),
  end_detail: z.string().max(100).nullable().optional()
}).strict();

export const ActivityAttemptSchema = z.object({
  id: uuid,
  session_id: uuid,
  patient_id: uuid,
  item_index: z.number().int().min(0).max(10_000),
  attempt_no: z.number().int().min(1).max(100),
  content_id: z.string().max(200).nullable(),
  content_version: z.string().max(64).nullable().optional(),
  difficulty: z.number().int().min(1).max(5),
  outcome: z.enum(['correct', 'incorrect', 'unscorable', 'recognition_failed', 'skipped', 'timeout', 'abandoned']),
  response_ms: z.number().int().min(0).max(3_600_000).nullable(),
  hints_used: z.number().int().min(0).max(100),
  input_mode: z.enum(['tap', 'voice']),
  asr_confidence: z.number().min(0).max(1).nullable(),
  caregiver_assisted: z.boolean().optional(),
  was_offline: z.boolean().optional(),
  responded_at: isoDate
}).strict();

const FamilyMemberSchema = z.object({
  id: z.string().max(100),
  name: shortText,
  relation: shortText,
  nickname: shortText.optional(),
  location: shortText.optional(),
  photoUrl: mediaUrl,
  favoriteSharedMemory: z.string().max(2000).optional(),
  phoneNumber: z.string().max(30).optional()
});

const RoutineItemSchema = z.object({
  id: z.string().max(100),
  time: z.string().max(20),
  activity: z.string().max(500),
  category: z.enum(['wake', 'tea', 'prayer', 'walk', 'meal', 'rest', 'evening', 'sleep']),
  contextualPrompt: z.string().max(1000)
});

const textList = z.array(z.string().max(500)).max(50);

/** The patient profile as stored in `patients.profile`. `id` and `isDemo` live in their own columns. */
export const PatientProfileSchema = z.object({
  name: z.string().trim().min(1).max(120),
  honorific: shortText,
  age: z.number().int().min(0).max(130),
  gender: z.string().max(40),
  primaryLanguage: z.string().min(2).max(10),
  hometown: shortText,
  pastProfession: shortText,
  interests: textList,
  favoriteMusic: textList,
  favoriteFood: textList,
  favoriteFestivals: textList,
  nostalgicMemories: textList,
  familyMembers: z.array(FamilyMemberSchema).max(50),
  familyPhotoUrl: mediaUrl.optional(),
  routine: z.array(RoutineItemSchema).max(50),
  fontSizePreference: z.enum(['normal', 'large', 'extra-large']),
  highContrastMode: z.boolean(),
  voiceSpeed: z.number().min(0.5).max(1.5),
  pronunciationNote: z.string().max(200).optional(),
  topicsToAvoid: z.array(z.string().max(100)).max(30).optional(),
  careNotes: z.string().max(2000).optional()
}).strict();
export type PatientProfileData = z.infer<typeof PatientProfileSchema>;

export const CreatePatientSchema = z.object({
  id: uuid,
  profile: PatientProfileSchema,
  time_zone: TimeZoneSchema.optional()
}).strict();

export const UpdatePatientSchema = z.object({
  base_version: z.number().int().min(1),
  profile: PatientProfileSchema,
  time_zone: TimeZoneSchema.optional()
}).strict();

export const OBSERVATION_CATEGORIES = [
  'sleep', 'fatigue', 'mood', 'discomfort_illness', 'routine_change', 'event', 'medication', 'environment', 'family_visit', 'general'
] as const;

/** Caregiver observation. Append-only: a correction or retraction is a new record that supersedes the original. */
export const ObservationSchema = z.object({
  id: uuid,
  patient_id: uuid,
  observed_at: isoDate,
  category: z.enum(OBSERVATION_CATEGORIES),
  severity: z.number().int().min(0).max(3).nullable(),
  note: z.string().max(4000),
  source: z.enum(['typed', 'dictated_confirmed']),
  kind: z.enum(['original', 'correction', 'retraction']),
  supersedes_id: uuid.nullable()
}).strict();

export const MEMORY_TYPES = ['person', 'place', 'event', 'food', 'music', 'routine', 'object', 'story', 'hobby', 'other'] as const;

/** Memory Bank item. Versioned: updates must name the version they were based on. */
export const MemorySchema = z.object({
  id: uuid,
  patient_id: uuid,
  type: z.enum(MEMORY_TYPES),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(4000),
  tags: z.array(z.string().max(60)).max(30),
  language: z.string().min(2).max(10),
  media_id: uuid.nullable(),
  person_name: z.string().max(200).nullable(),
  relationship: z.string().max(100).nullable(),
  event_date: calendarDate.nullable(),
  source: z.enum(['caregiver', 'patient_conversation', 'imported']),
  confirmation_state: z.enum(['unverified', 'caregiver_confirmed', 'outdated', 'corrected']),
  excluded: z.boolean(),
  exclusion_reason: z.string().max(1000).nullable(),
  review_due: calendarDate.nullable(),
  deleted_at: isoDate.nullable()
}).strict();

/** A line of a patient voice conversation (text only; migration 0003). */
export const ConversationTurnSchema = z.object({
  id: uuid,
  patient_id: uuid,
  session_id: uuid.nullable(),
  question_id: z.string().min(1).max(200),
  turn_no: z.number().int().min(0),
  speaker: z.enum(['sneha', 'patient']),
  text: z.string().min(1).max(2000),
  source: z.enum(['gemini', 'browser', 'tap', 'app']),
  mood: z.enum(['positive', 'neutral', 'sad', 'distressed', 'unclear']).nullable(),
  at: isoDate
}).strict();

export const MAX_PUSH_BATCH = 100;

export const PushItemSchema = z.discriminatedUnion('entity', [
  z.object({ entity: z.literal('activity_session'), data: ActivitySessionSchema }).strict(),
  z.object({ entity: z.literal('activity_attempt'), data: ActivityAttemptSchema }).strict(),
  z.object({ entity: z.literal('observation'), data: ObservationSchema }).strict(),
  z.object({ entity: z.literal('conversation_turn'), data: ConversationTurnSchema }).strict(),
  /** base_version 0 = new memory; otherwise the server version the edit was based on. */
  z.object({ entity: z.literal('memory'), data: MemorySchema, base_version: z.number().int().min(0) }).strict()
]).superRefine((item, ctx) => {
  if (item.entity === 'observation' && (item.data.kind === 'original') !== (item.data.supersedes_id === null)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['data', 'supersedes_id'], message: 'Corrections and retractions must name the observation they supersede; originals must not' });
  }
  if (item.entity === 'memory' && item.data.excluded && !item.data.exclusion_reason) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['data', 'exclusion_reason'], message: 'Give a reason when excluding a memory' });
  }
});

export const PushRequestSchema = z.object({
  patient_id: uuid,
  items: z.array(PushItemSchema).min(1).max(MAX_PUSH_BATCH)
}).strict();
export type PushRequest = z.infer<typeof PushRequestSchema>;

export const PullQuerySchema = z.object({
  patient_id: uuid,
  since: isoDate.optional()
});

// ── Report workflow (src/shared/report) ────────────────────────────────────
const MAX_REPORT_DAYS = 366;
const ReportPeriodSchema = z.object({ from: calendarDate, to: calendarDate }).refine(
  p => p.from <= p.to && (Date.parse(p.to) - Date.parse(p.from)) / 86_400_000 < MAX_REPORT_DAYS,
  'Choose a start date before the end date, at most one year apart'
);

export const CreateReportSchema = z.object({
  id: uuid,
  patient_id: uuid,
  period: ReportPeriodSchema,
  options: z.object({ include_observations: z.boolean(), activity_types: z.array(z.enum(ACTIVITY_TYPES)).max(ACTIVITY_TYPES.length) }).strict(),
  use_model: z.boolean()
}).strict();

const baseUpdatedAt = isoDate;
export const ReportActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('review'), base_updated_at: baseUpdatedAt, claim_id: uuid, verdict: z.enum(['accurate', 'incorrect', 'partly_accurate', 'unable_to_verify']), correction: z.string().max(4000).nullable().optional() }).strict(),
  z.object({ action: z.literal('revise'), base_updated_at: baseUpdatedAt }).strict(),
  z.object({ action: z.literal('approve'), base_updated_at: baseUpdatedAt, version_id: uuid }).strict(),
  z.object({ action: z.literal('edit'), base_updated_at: baseUpdatedAt, claim_id: uuid, text: z.string().min(1).max(600) }).strict()
]);

/** Coded facts only (no names, notes or record ids) for a stateless model draft. */
export const ModelDraftRequestSchema = z.object({
  patient_id: uuid,
  period: ReportPeriodSchema,
  facts: z.array(z.object({
    id: z.string().regex(/^F\d{1,4}$/),
    kind: z.enum(['measured', 'calculated', 'caregiver_context', 'limitation']),
    topic: z.enum(['coverage', 'activity', 'change', 'observation', 'plan', 'technical', 'limitation']),
    text: z.string().min(1).max(600)
  }).strict()).min(1).max(300)
}).strict();

// ── Personal conversation questions (src/shared/questions) ────────────────
const shortRef = z.string().min(1).max(120);
export const GenerateQuestionsSchema = z.object({
  /** The caregiver agreed to AI_QUESTION_CONSENT_V1 (suggestions), V2 or V3 (automatic questions) for this person. */
  consent: z.literal(true),
  consent_version: z.enum(['v1', 'v2', 'v3']),
  count: z.number().int().min(1).max(8),
  context: z.object({
    language: z.enum(['en', 'hi', 'as', 'lus']),
    honorific: z.string().min(1).max(60),
    topics: z.array(z.object({
      ref: shortRef,
      kind: z.enum(['family', 'place', 'festival', 'food', 'music', 'hobby', 'memory', 'routine', 'work', 'object', 'story']),
      label: z.string().min(1).max(80),
      detail: z.string().max(160)
    }).strict()).min(1).max(60),
    topicsToAvoid: z.array(z.string().max(80)).max(30),
    practiceRefs: z.array(shortRef).max(60),
    recentRefs: z.array(shortRef).max(60),
    notUnderstoodRefs: z.array(shortRef).max(60),
    easierDay: z.boolean(),
    /** Counts only, built on the device (src/shared/questions/practice.ts). */
    practiceNotes: z.array(z.object({ ref: shortRef, note: z.string().min(1).max(100) }).strict()).max(20).optional(),
    /** Photos for the picture step: the caregiver's words about each one (never the photo). */
    photos: z.array(z.object({ ref: shortRef, about: z.string().min(1).max(160) }).strict()).max(12).optional()
  }).strict()
}).strict();
