-- SNEHA initial schema (Phase 3).
-- Apply with the Supabase CLI (`supabase db push`) only after review. Never edit an applied
-- migration; add a new numbered file instead.
--
-- Access model: the browser talks only to /api (Vercel functions), which use the service-role
-- key and enforce care-team authorization in code. Row-level security is ALSO enabled below as
-- defence in depth, so the public anon key can never read or write patient data directly.

-- gen_random_uuid() is built into Postgres 13+; no extension needed.

-- Monotonic change counter used as the sync cursor (no timestamp ties).
create sequence if not exists sync_change_seq;

create or replace function set_change_seq() returns trigger
language plpgsql as $$
begin
  new.change_seq := nextval('sync_change_seq');
  new.updated_at := now();
  return new;
end $$;

-- ── Accounts ────────────────────────────────────────────────────────────────
create table profiles (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 120),
  created_at   timestamptz not null default now()
);

create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ── Patients and care teams ─────────────────────────────────────────────────
create table patients (
  id          uuid primary key,
  profile     jsonb not null,            -- validated by PatientProfileSchema in /api
  is_demo     boolean not null default false,
  version     integer not null default 1 check (version >= 1),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  change_seq  bigint not null default nextval('sync_change_seq')
);
create trigger patients_change before update on patients for each row execute function set_change_seq();

create table care_team (
  patient_id uuid not null references patients(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       text not null check (role in ('owner', 'caregiver', 'clinician_viewer')),
  created_at timestamptz not null default now(),
  primary key (patient_id, user_id)
);
create index care_team_user_idx on care_team(user_id);

-- ── Raw activity records (append-only; sessions may be closed once) ─────────
create table activity_sessions (
  id            uuid primary key,
  patient_id    uuid not null references patients(id) on delete cascade,
  activity_type text not null check (activity_type in ('photo_recall','object_recognition','pattern_sequence','story_recall','routine_recall')),
  difficulty    smallint not null check (difficulty between 1 and 5),
  language      text not null,
  started_at    timestamptz not null,
  ended_at      timestamptz,
  end_reason    text check (end_reason in ('completed','abandoned','timeout','interrupted','technical_error')),
  recorded_by   uuid references auth.users(id),
  updated_at    timestamptz not null default now(),
  change_seq    bigint not null default nextval('sync_change_seq')
);
create index activity_sessions_patient_seq_idx on activity_sessions(patient_id, change_seq);
create trigger activity_sessions_change before update on activity_sessions for each row execute function set_change_seq();

create table activity_attempts (
  id             uuid primary key,
  session_id     uuid not null references activity_sessions(id) on delete cascade,
  patient_id     uuid not null references patients(id) on delete cascade,
  item_index     integer not null check (item_index >= 0),
  attempt_no     integer not null check (attempt_no >= 1),
  content_id     text,
  difficulty     smallint not null check (difficulty between 1 and 5),
  outcome        text not null check (outcome in ('correct','incorrect','skipped','timeout','abandoned')),
  response_ms    integer check (response_ms >= 0),
  hints_used     integer not null default 0 check (hints_used >= 0),
  input_mode     text not null check (input_mode in ('tap','voice')),
  asr_confidence real check (asr_confidence between 0 and 1),
  responded_at   timestamptz not null,
  recorded_by    uuid references auth.users(id),
  updated_at     timestamptz not null default now(),
  change_seq     bigint not null default nextval('sync_change_seq')
);
create index activity_attempts_patient_seq_idx on activity_attempts(patient_id, change_seq);
create index activity_attempts_session_idx on activity_attempts(session_id);

-- ── Audit trail (append-only) ───────────────────────────────────────────────
create table audit_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid references auth.users(id),
  patient_id uuid references patients(id) on delete set null,
  action     text not null,
  entity     text not null,
  entity_id  text,
  meta       jsonb not null default '{}'::jsonb,
  at         timestamptz not null default now()
);
create index audit_log_patient_idx on audit_log(patient_id, at);

-- ── Atomic patient creation (patient + owner membership) ────────────────────
create or replace function create_patient_with_owner(p_id uuid, p_profile jsonb, p_owner uuid)
returns patients
language plpgsql security definer set search_path = public as $$
declare
  created patients;
begin
  insert into patients (id, profile) values (p_id, p_profile) returning * into created;
  insert into care_team (patient_id, user_id, role) values (p_id, p_owner, 'owner');
  return created;
end $$;
revoke all on function create_patient_with_owner(uuid, jsonb, uuid) from public, anon, authenticated;

-- ── Row-level security (defence in depth) ───────────────────────────────────
create or replace function is_care_team_member(p_patient uuid, p_roles text[])
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from care_team
    where patient_id = p_patient and user_id = auth.uid() and role = any(p_roles)
  );
$$;

alter table profiles          enable row level security;
alter table patients          enable row level security;
alter table care_team         enable row level security;
alter table activity_sessions enable row level security;
alter table activity_attempts enable row level security;
alter table audit_log         enable row level security;

create policy "own profile" on profiles
  for select using (user_id = auth.uid());

create policy "team reads patient" on patients
  for select using (is_care_team_member(id, array['owner','caregiver','clinician_viewer']));

create policy "team reads membership" on care_team
  for select using (is_care_team_member(patient_id, array['owner','caregiver','clinician_viewer']));

create policy "team reads sessions" on activity_sessions
  for select using (is_care_team_member(patient_id, array['owner','caregiver','clinician_viewer']));

create policy "team reads attempts" on activity_attempts
  for select using (is_care_team_member(patient_id, array['owner','caregiver','clinician_viewer']));

-- No insert/update/delete policies: with RLS enabled, writes are possible only through the
-- service role used by /api. audit_log has no policies at all (server-only).
