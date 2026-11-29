# SNEHA data model

Migrations: `supabase/migrations/0001_init.sql`, `0002_data_foundation.sql`. They are tested against a real Postgres engine (PGlite) in `supabase/tests/`, with Supabase's `auth` schema and API roles stubbed.

## Layers (never merged)

| Layer | Tables | Rule |
|---|---|---|
| Raw records | `activity_sessions`, `activity_attempts`, `observations` | Attempts and observations reject `UPDATE` (database trigger). A correction or retraction is a new observation with `supersedes_id`. A session can only be closed once. |
| Calculated | `metric_snapshots` | Recomputable from raw records and frozen per report. Stores `formula_version` and `source_change_seq`. |
| AI / template output | `report_versions`, `report_claims` | Content is immutable. Approval is recorded once. Each claim carries `kind` and `evidence` references. |
| Caregiver review | `claim_reviews` | Append-only. `incorrect` and `partly_accurate` verdicts require a correction. Review rounds 1 and 2. |
| Audit | `audit_log` | Append-only and server-only. |

## Tables

| Table | Purpose | Key fields |
|---|---|---|
| `profiles` | Caregiver/clinician account row, created when a user signs up | `user_id`, `display_name` |
| `patients` | Patient, with the profile stored as validated JSON | `profile` (checked by `PatientProfileSchema`), `time_zone` (IANA, default `Asia/Kolkata`), `is_demo`, `version` |
| `care_team` | Who may access a patient | `role` ∈ owner, caregiver, clinician_viewer |
| `activity_definitions` | Versioned activity descriptions | `(activity_type, version)`, `scoring_method`, `review_status` (all `prototype` until culturally reviewed). Frozen apart from `review_status`. |
| `activity_sessions` | One play of an activity | `activity_version` (FK to its definition), `end_reason`, `plan_id` |
| `activity_attempts` | One answer or outcome | `outcome`, `response_ms`, `hints_used`, `input_mode`, `asr_confidence`, `difficulty`, `content_version` |
| `observations` | Caregiver context (sleep, fatigue, mood, …) | `author_id` (always taken from the verified token), `observed_at` vs `entered_at`, `kind`, `supersedes_id` |
| `memories` | Memory Bank items | `source`, `confirmation_state` (unverified, caregiver_confirmed, outdated, corrected), `excluded` + `exclusion_reason`, `version`, soft delete |
| `media` | References to private storage objects (no binaries in the database) | `storage_path`, `mime_type` (allow-list), `byte_size` ≤ 10 MB, `sha256` |
| `patient_preferences` | Locale and presentation settings, kept separate from each other | interface, voice and speech-recognition language; `region_pack`; `theme_id` |
| `content_exclusions` | Content reported as incorrect, offensive or distressing, disabled for one patient | `content_ref`, `reason`, `active` |
| `session_plans` | Deterministic daily plans | Unique on `(patient_id, plan_date, algorithm_version, inputs_hash)`, so generation is idempotent; immutable |
| `metric_snapshots`, `reports`, `report_versions`, `report_claims`, `claim_reviews` | Report workflow (implemented in Prompt 9) | see Layers |

Every patient-scoped table has `patient_id` and row-level security that allows reads only by care-team members. No table allows writes from API roles; writes go through `/api` with the service-role key.

## Sync semantics (`POST /api/sync/push`)

| Entity | Retried upload | Changed upload | ID already used by another patient |
|---|---|---|---|
| `activity_session` | `duplicate` | close once → `applied`; otherwise `conflict` | `rejected: id_conflict` (no data returned) |
| `activity_attempt` | `duplicate` | `conflict` | `rejected: id_conflict` |
| `observation` | `duplicate` | `conflict` (send a correction instead) | `rejected: id_conflict` |
| `memory` | `duplicate` (with the current version) | needs `base_version` equal to the server version, otherwise `conflict` with the server copy | `rejected: id_conflict` |

Other rejections:
- `patient_mismatch`: the record names a different patient than the batch.
- `session_missing`: the attempt's session doesn't exist for this patient.
- `superseded_missing`: the observation being corrected doesn't exist for this patient.
- `media_missing`: the linked media doesn't exist for this patient.
- `memory_missing`: an update was sent for a memory the server doesn't have.

## Assumptions (Prompt 3)
- The patient profile stays a single validated JSON document. Family, routine and media get their own tables when Prompt 5 adds uploads.
- The client's existing observation categories (`routine`, …) will map to the server list (`routine_change`, …) in the sync phase.
- Activity definitions start as `prototype` because no cultural or content review has happened yet.
- Sync status on the device (pending, synced, conflict) is part of Prompt 10. The server already returns a status for each item.
- Logging: the server logs only unexpected errors, without request bodies or tokens. Clients receive a generic message (tested).
