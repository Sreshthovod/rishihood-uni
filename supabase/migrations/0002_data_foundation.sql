-- SNEHA data foundation (Prompt 3): time zone, versioned activity definitions, Memory Bank,
-- media, caregiver observations, locale preferences, content exclusions, session plans,
-- metric snapshots and the report review workflow.
--
-- Layers are kept separate by design:
--   raw records       activity_attempts, observations           (append-only)
--   calculated        metric_snapshots                           (recomputable, frozen per report)
--   AI / template     report_versions, report_claims             (immutable once written)
--   caregiver review  claim_reviews                              (append-only)

-- ── Shared helpers ──────────────────────────────────────────────────────────
-- Raw records are never edited in place; corrections are new rows. Deletion stays possible
-- (patient erasure cascades).
create or replace function forbid_update() returns trigger
language plpgsql as $$
begin
  raise exception '% rows are append-only; record a correction instead', tg_table_name
    using errcode = 'check_violation';
end $$;

create trigger activity_attempts_append_only before update on activity_attempts
  for each row execute function forbid_update();
create trigger audit_log_append_only before update on audit_log
  for each row execute function forbid_update();

-- ── Patient time zone (report day boundaries) ───────────────────────────────
alter table patients
  add column time_zone text not null default 'Asia/Kolkata' check (char_length(time_zone) between 1 and 64);

-- Patient creation now records the time zone (validated as IANA by /api).
drop function create_patient_with_owner(uuid, jsonb, uuid);
create function create_patient_with_owner(p_id uuid, p_profile jsonb, p_owner uuid, p_time_zone text default 'Asia/Kolkata')
returns patients
language plpgsql security definer set search_path = public as $$
declare
  created patients;
begin
  insert into patients (id, profile, time_zone) values (p_id, p_profile, p_time_zone) returning * into created;
  insert into care_team (patient_id, user_id, role) values (p_id, p_owner, 'owner');
  return created;
end $$;
revoke all on function create_patient_with_owner(uuid, jsonb, uuid, text) from public, anon, authenticated;

-- ── Versioned activity definitions ──────────────────────────────────────────
-- The guided conversation session is recorded like the five games (Prompt 6).
alter table activity_sessions drop constraint activity_sessions_activity_type_check;
alter table activity_sessions add constraint activity_sessions_activity_type_check
  check (activity_type in ('conversation','photo_recall','object_recognition','pattern_sequence','story_recall','routine_recall'));
alter table activity_sessions add column end_detail text check (char_length(end_detail) <= 100);

-- unscorable: answered, no single right answer. recognition_failed: speech not understood; never a wrong answer.
alter table activity_attempts drop constraint activity_attempts_outcome_check;
alter table activity_attempts add constraint activity_attempts_outcome_check
  check (outcome in ('correct','incorrect','unscorable','recognition_failed','skipped','timeout','abandoned'));
alter table activity_attempts
  add column caregiver_assisted boolean not null default false,
  add column was_offline        boolean not null default false;

create table activity_definitions (
  activity_type  text not null check (activity_type in ('conversation','photo_recall','object_recognition','pattern_sequence','story_recall','routine_recall')),
  version        integer not null check (version >= 1),
  domain         text not null,
  title          text not null,
  instructions   text not null,
  scoring_method text not null check (scoring_method in ('objective', 'not_scorable', 'mixed')),
  review_status  text not null check (review_status in ('prototype', 'reviewed', 'retired')),
  content        jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now(),
  primary key (activity_type, version)
);

-- A definition version is frozen once written; only its review status may change.
create or replace function freeze_activity_definition() returns trigger
language plpgsql as $$
begin
  if (new.activity_type, new.version, new.domain, new.title, new.instructions, new.scoring_method, new.content)
     is distinct from (old.activity_type, old.version, old.domain, old.title, old.instructions, old.scoring_method, old.content) then
    raise exception 'activity definitions are versioned; insert a new version instead' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger activity_definitions_frozen before update on activity_definitions
  for each row execute function freeze_activity_definition();

-- Version 1 describes the activities as they exist in the app today. Content has not been
-- culturally reviewed, so every definition starts as 'prototype'.
insert into activity_definitions (activity_type, version, domain, title, instructions, scoring_method, review_status) values
  ('conversation',       1, 'conversation and reminiscence', 'Guided Conversation', 'Three friendly questions, a familiar picture, then a short story with one question.', 'mixed', 'prototype'),
  ('photo_recall',       1, 'visual_memory',        'Photo & Memory Recall',           'Look at the photos, then choose who or what was shown.', 'objective', 'prototype'),
  ('object_recognition', 1, 'object_naming',        'Traditional Object Recognition',  'Choose the name of the familiar object.',               'objective', 'prototype'),
  ('pattern_sequence',   1, 'executive_function',   'Pattern & Sound Memory Sequence', 'Choose what comes next in the sequence.',               'objective', 'prototype'),
  ('story_recall',       1, 'narrative_recall',     'Cultural Story Reminiscence',     'Listen to the story, then answer a friendly question.', 'objective', 'prototype'),
  ('routine_recall',     1, 'temporal_orientation', 'Daily Routine Orientation',       'Choose what usually happens next in the day.',          'objective', 'prototype');

alter table activity_sessions
  add column activity_version integer not null default 1,
  add constraint activity_sessions_definition_fk
    foreign key (activity_type, activity_version) references activity_definitions (activity_type, version);

alter table activity_attempts
  add column content_version text check (char_length(content_version) <= 64);

-- ── Media (private storage; rows hold references, never binaries) ───────────
create table media (
  id           uuid primary key,
  patient_id   uuid not null references patients(id) on delete cascade,
  storage_path text not null unique check (char_length(storage_path) <= 512),
  mime_type    text not null check (mime_type in ('image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','video/mp4')),
  byte_size    integer not null check (byte_size > 0 and byte_size <= 10485760),
  sha256       text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  uploaded_by  uuid references auth.users(id),
  consent_note text check (char_length(consent_note) <= 1000),
  created_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  updated_at   timestamptz not null default now(),
  change_seq   bigint not null default nextval('sync_change_seq')
);
create index media_patient_idx on media(patient_id, change_seq);
create trigger media_change before update on media for each row execute function set_change_seq();

-- ── Memory Bank ─────────────────────────────────────────────────────────────
create table memories (
  id                 uuid primary key,
  patient_id         uuid not null references patients(id) on delete cascade,
  type               text not null check (type in ('person','place','event','food','music','routine','object','story','hobby','other')),
  title              text not null check (char_length(title) between 1 and 200),
  description        text not null default '' check (char_length(description) <= 4000),
  tags               text[] not null default '{}' check (cardinality(tags) <= 30),
  language           text not null check (char_length(language) between 2 and 10),
  media_id           uuid references media(id) on delete set null,
  person_name        text check (char_length(person_name) <= 200),
  relationship       text check (char_length(relationship) <= 100),
  event_date         date,                             -- for events, when it happened
  source             text not null check (source in ('caregiver','patient_conversation','imported')),
  confirmation_state text not null check (confirmation_state in ('unverified','caregiver_confirmed','outdated','corrected')),
  excluded           boolean not null default false,   -- "do not use in activities"
  exclusion_reason   text check (char_length(exclusion_reason) <= 1000),
  review_due         date,
  created_by         uuid references auth.users(id),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  version            integer not null default 1 check (version >= 1),
  deleted_at         timestamptz,
  change_seq         bigint not null default nextval('sync_change_seq')
);
create index memories_patient_idx on memories(patient_id, change_seq);
create trigger memories_change before update on memories for each row execute function set_change_seq();

-- ── Caregiver observations (append-only; corrections supersede) ─────────────
create table observations (
  id            uuid primary key,
  patient_id    uuid not null references patients(id) on delete cascade,
  author_id     uuid not null references auth.users(id),
  observed_at   timestamptz not null,
  entered_at    timestamptz not null default now(),
  category      text not null check (category in ('sleep','fatigue','mood','discomfort_illness','routine_change','event','medication','environment','family_visit','general')),
  severity      smallint check (severity between 0 and 3),
  note          text not null default '' check (char_length(note) <= 4000),
  source        text not null check (source in ('typed','dictated_confirmed')),
  kind          text not null check (kind in ('original','correction','retraction')),
  supersedes_id uuid references observations(id),
  change_seq    bigint not null default nextval('sync_change_seq'),
  check ((kind = 'original') = (supersedes_id is null))
);
create index observations_patient_idx on observations(patient_id, change_seq);
create trigger observations_append_only before update on observations
  for each row execute function forbid_update();

-- ── Locale and presentation preferences (Living Context Engine) ─────────────
create table patient_preferences (
  patient_id                  uuid primary key references patients(id) on delete cascade,
  interface_language          text not null default 'en',
  voice_language              text not null default 'en',
  speech_recognition_language text not null default 'en',
  region_pack                 text,
  theme_id                    text,
  preferred_topics            text[] not null default '{}',
  accessibility               jsonb not null default '{}'::jsonb,
  version                     integer not null default 1 check (version >= 1),
  updated_by                  uuid references auth.users(id),
  updated_at                  timestamptz not null default now(),
  change_seq                  bigint not null default nextval('sync_change_seq')
);
create trigger patient_preferences_change before update on patient_preferences
  for each row execute function set_change_seq();

-- Content a caregiver reported as incorrect, offensive or distressing; disabled for that patient.
create table content_exclusions (
  id          uuid primary key,
  patient_id  uuid not null references patients(id) on delete cascade,
  content_ref text not null check (char_length(content_ref) between 1 and 200),
  reason      text not null check (reason in ('incorrect','offensive','distressing','not_relevant','other')),
  note        text check (char_length(note) <= 1000),
  active      boolean not null default true,
  created_by  uuid references auth.users(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  change_seq  bigint not null default nextval('sync_change_seq')
);
create index content_exclusions_patient_idx on content_exclusions(patient_id, change_seq);
create trigger content_exclusions_change before update on content_exclusions
  for each row execute function set_change_seq();

-- ── Session plans (deterministic, reproducible) ─────────────────────────────
create table session_plans (
  id                uuid primary key,
  patient_id        uuid not null references patients(id) on delete cascade,
  plan_date         date not null,
  algorithm_version text not null,
  inputs_hash       text not null check (inputs_hash ~ '^[0-9a-f]{64}$'),
  inputs            jsonb not null,      -- ids of the records the plan was based on
  items             jsonb not null,
  explanation       jsonb not null,
  created_at        timestamptz not null default now(),
  unique (patient_id, plan_date, algorithm_version, inputs_hash)
);
create trigger session_plans_immutable before update on session_plans
  for each row execute function forbid_update();

alter table activity_sessions add column plan_id uuid references session_plans(id);

-- ── Calculated metrics, frozen per report ───────────────────────────────────
create table metric_snapshots (
  id               uuid primary key,
  patient_id       uuid not null references patients(id) on delete cascade,
  period_start     date not null,
  period_end       date not null check (period_end >= period_start),
  time_zone        text not null,
  formula_version  text not null,
  metrics          jsonb not null,
  source_change_seq bigint not null,   -- data included up to this change sequence
  computed_at      timestamptz not null default now(),
  computed_by      uuid references auth.users(id)
);
create trigger metric_snapshots_immutable before update on metric_snapshots
  for each row execute function forbid_update();

-- ── Report workflow ─────────────────────────────────────────────────────────
create table reports (
  id           uuid primary key,
  patient_id   uuid not null references patients(id) on delete cascade,
  period_start date not null,
  period_end   date not null check (period_end >= period_start),
  status       text not null check (status in ('draft','in_review','revision_needed','approved','superseded','failed')),
  snapshot_id  uuid references metric_snapshots(id),
  created_by   uuid references auth.users(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  version      integer not null default 1 check (version >= 1),
  change_seq   bigint not null default nextval('sync_change_seq')
);
create trigger reports_change before update on reports for each row execute function set_change_seq();

create table report_versions (
  id            uuid primary key,
  report_id     uuid not null references reports(id) on delete cascade,
  patient_id    uuid not null references patients(id) on delete cascade,
  version_no    integer not null check (version_no >= 1),
  content       jsonb not null,
  generated_by  text not null check (generated_by in ('template','ai_model','caregiver_edit')),
  model_id      text,
  prompt_version text,
  created_at    timestamptz not null default now(),
  approved_by   uuid references auth.users(id),
  approved_at   timestamptz,
  unique (report_id, version_no),
  check ((approved_by is null) = (approved_at is null))
);

-- Version content is immutable; approval can be recorded once and never changed.
create or replace function guard_report_version() returns trigger
language plpgsql as $$
begin
  if (new.content, new.version_no, new.report_id, new.patient_id, new.generated_by)
     is distinct from (old.content, old.version_no, old.report_id, old.patient_id, old.generated_by) then
    raise exception 'report versions are immutable; create a new version' using errcode = 'check_violation';
  end if;
  if old.approved_at is not null and (new.approved_at, new.approved_by) is distinct from (old.approved_at, old.approved_by) then
    raise exception 'approval cannot be changed once recorded' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger report_versions_guard before update on report_versions
  for each row execute function guard_report_version();

create table report_claims (
  id                uuid primary key,
  report_version_id uuid not null references report_versions(id) on delete cascade,
  patient_id        uuid not null references patients(id) on delete cascade,
  seq               integer not null check (seq >= 0),
  text              text not null check (char_length(text) between 1 and 4000),
  kind              text not null check (kind in ('measured','calculated','interpretation','caregiver_context','limitation')),
  evidence          jsonb not null default '[]'::jsonb,   -- [{ "type": "attempt", "id": "..." }, ...]
  unique (report_version_id, seq)
);
create trigger report_claims_immutable before update on report_claims
  for each row execute function forbid_update();

create table claim_reviews (
  id           uuid primary key,
  claim_id     uuid not null references report_claims(id) on delete cascade,
  patient_id   uuid not null references patients(id) on delete cascade,
  reviewer_id  uuid not null references auth.users(id),
  review_round smallint not null check (review_round in (1, 2)),
  verdict      text not null check (verdict in ('accurate','incorrect','partly_accurate','unable_to_verify')),
  correction   text check (char_length(correction) <= 4000),
  reviewed_at  timestamptz not null default now(),
  check (verdict in ('accurate','unable_to_verify') or correction is not null)
);
create trigger claim_reviews_append_only before update on claim_reviews
  for each row execute function forbid_update();

-- ── Row-level security for the new tables (reads only; writes go through /api) ──
alter table activity_definitions enable row level security;
alter table media                enable row level security;
alter table memories             enable row level security;
alter table observations         enable row level security;
alter table patient_preferences  enable row level security;
alter table content_exclusions   enable row level security;
alter table session_plans        enable row level security;
alter table metric_snapshots     enable row level security;
alter table reports              enable row level security;
alter table report_versions      enable row level security;
alter table report_claims        enable row level security;
alter table claim_reviews        enable row level security;

create policy "signed-in users read activity definitions" on activity_definitions
  for select using (auth.uid() is not null);

do $$
declare t text;
begin
  foreach t in array array['media','memories','observations','patient_preferences','content_exclusions',
                           'session_plans','metric_snapshots','reports','report_versions','report_claims','claim_reviews']
  loop
    execute format(
      'create policy "team reads %1$s" on %1$I for select using (is_care_team_member(patient_id, array[''owner'',''caregiver'',''clinician_viewer'']))', t);
  end loop;
end $$;

-- ── Private storage bucket for Memory Bank media (Supabase only) ────────────
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('patient-media', 'patient-media', false, 10485760,
            array['image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','video/mp4'])
    on conflict (id) do nothing;
  end if;
end $$;
