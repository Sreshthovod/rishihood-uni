# SNEHA — Architecture

Status: approved 2026-10-22. Decisions: Supabase (Postgres + Auth + Storage, Mumbai region), caregiver sign-in with email + password, Vercel hosting, Dexie for the local cache and offline use, `sneha_mobile/` frozen.

Implementation progress is tracked by phase at the end of this document.

## 0. Audit baseline (re-verified 2026-10-22)
- Frontend: React 18 + Vite 6 + TS 5.7 + Tailwind 4, SPA, state in `src/context/SnehaContext.tsx`, no router.
- Backend / API / DB / auth: **none**. No `fetch` calls (REA static analysis), no `.env`, no `import.meta.env`, no Vercel/Netlify/Docker/CI config.
- Persistence: localStorage only (`services/storageService.ts`, prefix `sneha_app_`) plus 3 duplicate result stores and 2 memory models.
- Report calculations: `DoctorReport.tsx` hardcoded domain scores; `computeDailyVitality()` returns 88 with no data; `generateLongitudinalReport()` fabricates a Day-1 summary; `INITIAL_*` mock seeds persisted on first load.
- `sneha_mobile/` (Flutter): frozen; not touched.
- Nothing to preserve on the backend side, because no backend exists. All existing UI, components and styling are preserved. Only their data plumbing changes.

## 1. Architecture & data flow

```
 ┌──────────────────────── Browser / Capacitor WebView ───────────────────────┐
 │ Existing React screens (unchanged JSX/styling)                              │
 │        │ hooks: usePatient(), useAttempts(), useReportMetrics() ...         │
 │        ▼                                                                    │
 │  Domain layer  (pure TS: types, zod schemas, calculations, adaptation)      │
 │        ▼                                                                    │
 │  Repository interface  (PatientRepo, AttemptRepo, ObservationRepo, ...)     │
 │        ▼                                                                    │
 │  Dexie (IndexedDB): local cache + drafts + outbox + sync cursors            │
 │        ▼  SyncEngine (push outbox / pull changes, backoff, conflict queue)  │
 └────────│────────────────────────────────────────────────────────────────────┘
          │ HTTPS, Authorization: Bearer <Supabase JWT>
          ▼
 ┌──────────── Vercel ────────────┐        ┌──────────── Supabase (ap-south-1 Mumbai) ───────────┐
 │ Static SPA (vite build → dist) │        │ Auth (caregiver accounts)                            │
 │ /api/* Vercel Functions (Node) │──SQL──▶│ Postgres (source of truth, RLS enabled)              │
 │  - verify JWT                  │        │ Storage: private bucket for Memory Bank media        │
 │  - authorize (care-team role)  │──────▶ │   (signed URLs, short TTL)                           │
 │  - zod-validate input          │        └──────────────────────────────────────────────────────┘
 │  - holds service-role key      │
 └────────────────────────────────┘
```

Rules:
- The frontend never holds privileged keys. It uses the Supabase **anon** key only for sign-in. All data reads and writes go through `/api/*`.
- `/api` uses the service-role key server-side and enforces authorization in code. **RLS is also enabled** as defence in depth, so a leaked anon key can't read data.
- Patient mode needs no login. It runs on a device already signed in by a caregiver, and leaving patient mode requires a local caregiver PIN.

### Why these choices
| Concern | Choice | Reason | Rejected alternatives |
|---|---|---|---|
| Frontend hosting | **Vercel** static SPA | Vite builds natively. Preview deploys per branch. Free tier adequate. | — |
| Backend | **Vercel Functions** in `/api` (Node runtime) | Same repo and deploy, secrets stay in Vercel env vars, no separate server to run | Express on Render/Railway (an extra service to operate) |
| Database | **Supabase Postgres, Mumbai region** | Relational data fits the attempts/observations/reports model. Mumbai region is relevant to DPDP data handling. Includes Auth and Storage, so fewer vendors. | Vercel has no database of its own. Neon + Better Auth works but means more glue. Firebase (NoSQL) is a poor fit for analytics and audit. |
| Auth | **Supabase Auth**, email + password with email verification (magic link optional). Care-team roles held in our own table. | Mature, free, JWT verifiable server-side | Phone OTP (costs SMS money; can be added later) |
| Media | Supabase Storage, private bucket | Removes base64-in-localStorage quota failures | — |
| Validation | **zod** shared by client and server | One schema, used in both places | — |

New dependencies (minimal): `dexie`, `zod`, `@supabase/supabase-js`. Dev: `vitest`, `fake-indexeddb`, `jsdom`, `@vercel/node` (types only). Not adding: ORMs, state libraries, UI kits.

## 2. Database schema (Postgres) & migrations

All ids are client-generatable UUIDv4, so offline creation stays idempotent. Every mutable table has `created_at`, `updated_at`, `version int`, `deleted_at` (soft delete).

- `profiles(user_id PK → auth.users, display_name, phone, created_at)`: caregiver/clinician accounts
- `patients(id, display_name, honorific, birth_year, gender, primary_language, interface_language, voice_language, region_pack, hometown, past_profession, interests jsonb, preferences jsonb, is_demo bool, …)`
- `care_team(patient_id, user_id, role ∈ {owner, caregiver, clinician_viewer}, PK(patient_id,user_id))`: **every authorization check goes through this table**
- `family_members(id, patient_id, name, relation, nickname, location, phone, media_id, note)`
- `routine_items(id, patient_id, local_time, category, activity, prompt)`
- `care_reminders(id, patient_id, category, scheduled_time, details)` + `reminder_events(id, reminder_id, status, at, recorded_by)` (append-only)
- `media(id, patient_id, storage_path, mime, bytes, sha256, uploaded_by)`
- `memories(id, patient_id, type, title, description, tags text[], media_id, person_name, relationship, source ∈ {caregiver, patient_speech, game}, review_status ∈ {pending, accepted, rejected}, reviewed_by)`
- `activity_sessions(id, patient_id, activity_type, started_at, ended_at, end_reason ∈ {completed, abandoned, timeout, interrupted, technical_error}, difficulty, language, content_pack_version, plan_id, device_id)`
- `activity_attempts(id, session_id, patient_id, item_index, content_id, presented_at, responded_at, response_ms, outcome ∈ {correct, incorrect, skipped, timeout}, attempt_no, hints_used, input_mode ∈ {tap, voice}, asr_confidence)` **append-only**
- `observations(id, patient_id, author_id, observed_at, entered_at, category, severity 0–3, note, status ∈ {recorded, corrected, retracted}, supersedes_id)` **append-only (corrections are new rows)**
- `adaptation_decisions(id, patient_id, decided_at, activity_type, difficulty_before, difficulty_after, rule_ids text[], inputs jsonb, explanation)`
- `reports(id, patient_id, period_start, period_end, status ∈ {draft, in_review, revised, second_review, approved}, created_by)` → `report_claims(id, report_id, seq, text, kind ∈ {measured, calculated, interpretation}, evidence jsonb)` → `claim_reviews(id, claim_id, reviewer_id, verdict, correction, at)` → `report_versions(id, report_id, version, content jsonb, approved_by, approved_at, pdf_media_id)` (immutable)
- `audit_log(id, actor_id, patient_id, action, entity, entity_id, at, meta jsonb)` append-only
- Derived metrics are **not stored as truth**. They are computed from attempts, and cached server-side later only if needed.

Migrations: SQL files in `supabase/migrations/NNNN_*.sql`, applied with the Supabase CLI (`supabase db push`). Never auto-applied in production without your approval. Seed data: a single **synthetic demo patient** fixture, loaded only via an explicit "Load demo patient (synthetic)" button and flagged `is_demo=true` everywhere it appears.

Local migration: on first run of the new version, read existing `sneha_app_*` / `sneha_*_v2` keys:
1. Export a JSON backup the caregiver can download.
2. Import profile, family, routine, reminders and caregiver-created memories into Dexie, marked `pending_upload`.
3. **Do not import** `INITIAL_*` mock seeds, fabricated metrics, longitudinal scores or anomalies. Old activity metrics are imported as `legacy_unverified` and excluded from calculations because they only contain correct answers.

The migration is idempotent (guarded by a flag).

## 3. Backend API (Vercel Functions, JSON, zod-validated)

Every request carries a Bearer JWT. The server resolves the user, checks `care_team` for the patient, validates the body, and writes `audit_log` for mutations.

| Method & path | Role | Purpose |
|---|---|---|
| `GET /api/me` | any | profile + patients + roles |
| `POST /api/patients` | auth | create patient (caller becomes owner) |
| `GET/PATCH /api/patients/:id` | team / owner,caregiver | read/update (PATCH requires `version`, 409 on stale) |
| `POST /api/patients/:id/team` | owner | invite caregiver/clinician |
| `POST /api/sync/push` | caregiver+ | batch of outbox mutations `{id, entity, op, payload, base_version}` → per-item `{status: applied|duplicate|conflict|rejected, server_row}` |
| `GET /api/sync/pull?patient_id&since=<cursor>` | team | changed rows since cursor, new cursor |
| `POST /api/media/upload-url` / `GET /api/media/:id/url` | caregiver+ / team | signed upload/download URLs |
| `GET /api/patients/:id/metrics?from&to&granularity` | team | server-side run of the same calculation module |
| `POST /api/reports` … `/claims/:id/review`, `/approve`, `/versions/:v/pdf` | per phase | report workflow (later phase) |

Errors use one shape: `{error: {code, message, details}}`. Requests are rate-limited per user and payload size is capped.

## 4. Local-first persistence & sync

- **Dexie tables** mirror server tables, plus `outbox(id, entity, op, payload, base_version, attempts, last_error, next_retry_at)`, `sync_state(patient_id, cursor, last_ok_at)` and `conflicts`.
- **Writes**: the repository writes the local row and an outbox entry in **one Dexie transaction**, and the UI updates immediately.
- **Push**: triggered on app start, on the `online` event, after writes (debounced 2 s), and every 60 s while visible. Batches of up to 100. Exponential backoff (1 s → 5 min, jittered). 4xx validation errors move the item to `rejected` and are shown to the caregiver. 401 triggers re-auth.
- **Pull**: cursor-based `updated_at > since`, applied in a transaction. Rows deleted on the server are tombstoned.
- **Conflicts**:
  - Append-only entities (attempts, observations, reminder events, claim reviews, audit) can't conflict. The UUID makes retries idempotent (`duplicate`).
  - Mutable entities (patient profile, memories, routine, family, reminders) use optimistic concurrency with `version`. On a 409 the server copy is kept locally and the local edit goes to `conflicts`. The caregiver sees a "Review conflicting edit" card with both values and chooses. Low-risk UI preferences (font size, contrast, voice speed) are last-writer-wins.
  - Report approval and claim review are **online-only** actions (shown disabled with an explanation when offline).
- **UI states**: a global sync badge showing synced / syncing / offline (n pending) / errors (n), and per-screen loading, empty and error states. Logout requires a confirmation if the outbox isn't empty.
- **Device storage**: patient data in IndexedDB is cleared on logout. At-rest encryption of the cache is a later hardening phase.

## 5. Report-calculation specification

See [REPORT_CALCULATIONS.md](REPORT_CALCULATIONS.md). It is the authoritative specification and matches `src/domain/metrics.ts`.

## 6. Testing strategy & roadmap

Testing:
- **Vitest** unit tests: calculations, zod schemas, adaptation rules, migration.
- Repository and sync tests with `fake-indexeddb` and a mocked `fetch`.
- API handler tests with a stub DB adapter. Authorization tests for every route (non-member → 403, viewer write → 403, stale version → 409).
- Runtime verification of the real app with REA browser scenarios.
- CI later (GitHub Actions: `tsc`, `vitest`, `vite build`), but only when you want the repo pushed.

Phases (each ends with tsc + vitest + vite build + runtime check, then a stop for review):
1. **Calculations & honest reporting.** Pure `src/domain/metrics.ts` with tests first. Remove fabricated numbers from DoctorReport, the dashboard vitality and `generateLongitudinalReport`. Add empty states. Explicit synthetic demo-patient loader. Vitest setup.
2. **Local data layer.** Repository interfaces, Dexie implementation, localStorage migration with backup. Single attempt-recording path capturing every outcome. Persisted difficulty.
3. **Backend foundation.** Supabase SQL migrations + RLS, `/api` functions, auth screens (caregiver sign-in), `.env.example`, `vercel.json`. Needs your Supabase and Vercel projects and env vars. Testable locally with stubs before then.
4. **Sync engine.** Outbox, push/pull, conflicts UI, sync badge.
5. Onwards (from the approved roadmap): observations v2 → conservative adaptation → analytics UI → evidence timeline → language/region engine → offline PWA → AI report workflow → hardening.

`sneha_mobile/`: frozen. [FLUTTER_APP_FROZEN.md](FLUTTER_APP_FROZEN.md) records its state and the conditions for resuming: shared API contract stable, auth flow defined, and owner approval.

## Phase status
| Phase | Status |
|---|---|
| 1. Calculations & honest reporting | Implemented 2026-10-22. tsc, vitest (20 tests) and vite build pass. Verified in the browser with REA on a fresh profile. |
| 2. Local data layer (Dexie, migration, full attempt recording) | Implemented 2026-10-22. tsc, vitest (40 tests) and vite build pass. Recording and IndexedDB persistence across a reload verified in the browser with REA. |
| 3. Backend foundation (Supabase, /api, auth) | Implemented 2026-10-22 against test doubles: 64 tests pass (including API authorization, validation, idempotent push, conflict and pull-paging tests), both type checks pass, and every route bundles and runs under Node (503 when unconfigured, 401 without a token). **Not yet verified against a real Supabase project**; see [BACKEND_SETUP.md](BACKEND_SETUP.md). |
| 4. Sync engine | Implemented 2026-10-23 as Prompt 10 (website); see the Prompt 10 row. |
| Prompt 3. Data foundation | Implemented 2026-10-22: migration 0002, synthetic seed, observation and memory sync, a fix for a cross-patient id leak in push, and patient time zone. 100 tests pass, including migrations and row-level security on real Postgres (PGlite). See [DATA_MODEL.md](DATA_MODEL.md). |
| Prompt 4. Language/region context | Implemented 2026-10-22: separate screen, spoken and recognition languages; a locale registry derived from shipped files; safe speech fallback; content reporting and removal; theme no longer tied to language. Verified in the browser with REA. See [LANGUAGE_SUPPORT.md](LANGUAGE_SUPPORT.md). |
| Prompt 5. Day-0 onboarding & Memory Bank | Implemented 2026-10-22: one Memory Bank model with confirmation states and provenance; photos stored as files on the device with consent; migration with backup; Day-0 checklist; fabricated stock photos removed. Verified in the browser with REA, except photo upload, which is covered by unit tests. See [MEMORY_BANK.md](MEMORY_BANK.md). |
| Prompt 6. Activity library & recording | Implemented 2026-10-22: versioned activity library; outcomes that are never counted as wrong; skip, caregiver-help and break controls; the guided session recorded for real (a fabricated metric removed); session recovery; daily plan; synthetic Day 0–2 fixture. Verified in the browser with REA, where a start-up migration race was found and fixed. See [ACTIVITIES.md](ACTIVITIES.md). |
| Prompt 7. Adaptive next-day engine | Implemented 2026-10-22: deterministic, explained levels that change at most one step a day and only after comparable practice on 2+ days; caregiver notes gain an "effect on today" and can ease or shorten today (never harden); missing context shown as unknown; per-answer level changes removed; plans stored (Dexie v3). 184 tests pass; verified in the browser with REA (note with "A lot" → rest suggested, survives reload). See [ADAPTATION.md](ADAPTATION.md). |
| Prompt 8. Analytics & Evidence Timeline | Implemented 2026-10-22: analytics in Cognitive Stats from recorded data only (one filter row; missing shown as missing; denominators; accuracy only for objectively scored activities; trends split by level/language/version with change markers; response-time distribution; source labels; data dictionary) and an Evidence Timeline of sessions, caregiver notes and plan decisions. Duplicate records count once. 199 tests pass, including chart totals checked against the synthetic fixture in IndexedDB; verified in the browser with REA on the demo patient. See [ANALYTICS.md](ANALYTICS.md). |
| Prompt 9. Verified report workflow | Implemented 2026-10-22: frozen evidence snapshot; rule-based drafter plus optional Gemini (server-only key, coded facts only) behind a validator that removes invented numbers, ids and clinical claims; claim-level review; revision from reviews only (disputed measurements kept and flagged); second review, explicit approval, edits supersede approval; export of the approved version only (browser print to PDF). On the device (Dexie v4) and through /api/reports. 230 tests pass; all routes bundle and run under Node; full workflow verified in the browser with REA. Gemini and the Supabase report store not yet run against the real services. See [REPORT_WORKFLOW.md](REPORT_WORKFLOW.md). |
| Next-day item personalisation | Implemented 2026-10-23 (before Prompt 10, at the owner's request): photos, objects, patterns, stories and routine steps are chosen per day from each item's history (spaced practice; items that needed help come back the next day with a clue offered early; neutral outcomes ignored; at most half a session is practice). Today's Plan shows the focus. 245 tests pass. The guided conversation's questions are not rotated yet. Browser check pending (REA disconnected). See [PERSONALISATION.md](PERSONALISATION.md). |
| Personal conversation questions | Implemented 2026-10-23: the guided conversation asks a warm opener plus 2 personal questions per day, from rule-based templates over the caregiver's entries (en/hi/as/lus), optional Gemini suggestions (caregiver consent; approved one by one; checked on server and device; 20/day limit) and built-in fallbacks; chosen by recent performance (practised people first, rotation, not-understood later, gentle on harder days). 278 tests pass; real Gemini run on a synthetic profile in English, Hindi and Assamese; browser walk-through pending (REA disconnected). Updated 2026-10-23: Gemini questions are made automatically (consent v2, no per-question approval, safety checks on server and device, at most 4 runs a day), mistakes in every activity become next-session topics, and the session's picture step shows the caregiver's photos with a question about the moment ("Who is with you?" first for a person being practised). Updated 2026-10-24 (owner decision): Gemini's wording is no longer filtered; questions are kept as written unless they are not about a topic or photo sent (consent v3). See [PERSONAL_QUESTIONS.md](PERSONAL_QUESTIONS.md). |
| Prompt 10. Offline website and sync | Implemented 2026-10-23 for the website: service worker (vite-plugin-pwa; app, fonts and voice prompts offline; videos and AI need the network); automatic two-way sync for signed-in caregivers (profile, sessions, answers, notes, memories without photos) with a derived outbox, safe retries, conflicts flagged for the caregiver, revoked access and clock-drift handling; status in the caregiver header and account card; remove-from-device. 293 tests pass; offline reload verified in a browser with the server stopped; two-device sync verified against the real Supabase. Photos, plans, reports and the question bank stay on the device. See [OFFLINE_SYNC.md](OFFLINE_SYNC.md). |
| Prompt 11. Voice conversation | Implemented 2026-10-23: in the guided conversation SNEHA speaks each personal question with Gemini's voice (cached on the device, so Assamese and Mizo are spoken), records the answer until a pause, and Gemini understands it and replies personally with up to 2 follow-ups (1 on a harder day), checked by the same safety rules before anything is spoken; not understood → ask once more, then taps, never scored wrong; distress → comfort and stop. Caregiver voice consent; audio never stored; transcripts kept and synced (migration 0003) and shown in the Evidence Timeline; mentions become unconfirmed memory suggestions. Falls back to the device path when signed out, offline or on failure. 330 tests pass; real Gemini round-trips on synthetic speech in en/hi/as/lus. The spoken path in a browser needs the owner's microphone test. See [VOICE_CONVERSATION.md](VOICE_CONVERSATION.md). |
| Regional themes | Implemented 2026-10-23: every region has a real photograph of a well-known place there as its wallpaper (Wikimedia Commons, free licences, credited on screen; dimmed in the patient's evening and night; the drawn scenes remain as a fallback if a photo cannot load), and the region's colour becomes the app's accent (white text kept readable, tested for all 15). See [THEMES.md](THEMES.md). |
| Report quick check | Implemented 2026-10-23: the clinician report no longer asks the caregiver to judge every statement. It shows key figures and a summary; the caregiver answers "do the results look right?", ticks what applied (unwell, poor sleep, medicines changed, routine change, low mood, more help) and adds comments; SNEHA drafts the final report again (Gemini sees coded facts and ticked sentences only; comments are quoted, never sent), checks it, and the caregiver confirms it in one step; download as a real PDF. See [REPORT_WORKFLOW.md](REPORT_WORKFLOW.md). |
| Day-by-day progress | Implemented 2026-10-23: Cognitive Stats opens with Day 1 (first practice day) … today, a week at a time: overall cards, a right-first-time chart (% only from 5 scored answers, smaller days as "3 of 4"), a stacked practice chart, and a day table with week total and per-activity breakdown; gaps shown as "no practice". Same metric rules as the analytics. See [ANALYTICS.md](ANALYTICS.md). |

### Phase 3 implementation notes
- The patient profile is stored as one validated JSON document (`patients.profile`, checked by `PatientProfileSchema`) with optimistic `version` checks. Family, routine and memories move to their own tables when they get individual sync and media upload.
- The sync cursor is a server change sequence (`change_seq`) instead of a timestamp, so paging never skips rows that share a timestamp.
- Push results are per item: `applied`, `duplicate`, `conflict` (with the server copy) or `rejected` (with a reason). Demo-patient data is refused.
- Rate limiting is not implemented yet. Vercel has no built-in limiter; this is planned for the hardening phase. Request bodies are capped at 1 MB and push batches at 100 items.
- The leave-patient-mode PIN is still pending; it is planned with the sync phase.
