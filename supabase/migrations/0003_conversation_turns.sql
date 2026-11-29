-- SNEHA 0003: what was said in patient voice conversations (docs/VOICE_CONVERSATION.md).
-- Text only: recordings are never stored. Patient words from speech are machine transcriptions and may
-- contain mistakes. Append-only, like the other raw records; readable by the patient's care team.

create table conversation_turns (
  id           uuid primary key,
  patient_id   uuid not null references patients(id) on delete cascade,
  session_id   uuid,
  question_id  text not null check (char_length(question_id) between 1 and 200),
  turn_no      integer not null check (turn_no >= 0),
  speaker      text not null check (speaker in ('sneha', 'patient')),
  text         text not null check (char_length(text) between 1 and 2000),
  source       text not null check (source in ('gemini', 'browser', 'tap', 'app')),
  mood         text check (mood in ('positive', 'neutral', 'sad', 'distressed', 'unclear')),
  at           timestamptz not null,
  recorded_by  uuid references auth.users(id),
  change_seq   bigint not null default nextval('sync_change_seq')
);
create index conversation_turns_patient_idx on conversation_turns(patient_id, change_seq);
create trigger conversation_turns_append_only before update on conversation_turns
  for each row execute function forbid_update();

alter table conversation_turns enable row level security;
create policy "team reads conversation_turns" on conversation_turns
  for select using (is_care_team_member(patient_id, array['owner', 'caregiver', 'clinician_viewer']));
