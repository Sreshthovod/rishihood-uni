-- LOCAL DEVELOPMENT ONLY. `supabase db reset` runs this on a local stack; `supabase db push`
-- never applies it. Everything here is synthetic: fictional people, no real patient data.
--
-- Sign-in for the synthetic caregiver is not seeded (no password is stored here). Create your
-- own local account in the app and add yourself to the care team if you need access:
--   insert into care_team (patient_id, user_id, role)
--   values ('5e5e5e5e-0000-4000-8000-000000000001', '<your local user id>', 'caregiver');

insert into auth.users (id, email)
values ('5e5e5e5e-0000-4000-8000-0000000000aa', 'synthetic.caregiver@example.test')
on conflict (id) do nothing;

select create_patient_with_owner(
  '5e5e5e5e-0000-4000-8000-000000000001',
  jsonb_build_object(
    'name', 'Synthetic Demo Patient', 'honorific', '', 'age', 74, 'gender', '',
    'primaryLanguage', 'as', 'hometown', '', 'pastProfession', '',
    'interests', '[]'::jsonb, 'favoriteMusic', '[]'::jsonb, 'favoriteFood', '[]'::jsonb,
    'favoriteFestivals', '[]'::jsonb, 'nostalgicMemories', '[]'::jsonb,
    'familyMembers', '[]'::jsonb, 'routine', '[]'::jsonb,
    'fontSizePreference', 'large', 'highContrastMode', false, 'voiceSpeed', 0.95
  ),
  '5e5e5e5e-0000-4000-8000-0000000000aa',
  'Asia/Kolkata'
)
where not exists (select 1 from patients where id = '5e5e5e5e-0000-4000-8000-000000000001');

update patients set is_demo = true where id = '5e5e5e5e-0000-4000-8000-000000000001';

insert into memories (id, patient_id, type, title, description, tags, language, source, confirmation_state, created_by)
values
  ('5e5e5e5e-0000-4000-8000-000000000101', '5e5e5e5e-0000-4000-8000-000000000001', 'place',
   'Synthetic tea garden', 'Fictional example memory for local testing.', '{garden}', 'as', 'caregiver', 'caregiver_confirmed',
   '5e5e5e5e-0000-4000-8000-0000000000aa'),
  ('5e5e5e5e-0000-4000-8000-000000000102', '5e5e5e5e-0000-4000-8000-000000000001', 'music',
   'Synthetic folk song', 'Fictional; mentioned in conversation, not yet confirmed.', '{music}', 'as', 'patient_conversation', 'unverified',
   '5e5e5e5e-0000-4000-8000-0000000000aa')
on conflict (id) do nothing;

insert into observations (id, patient_id, author_id, observed_at, category, severity, note, source, kind)
values ('5e5e5e5e-0000-4000-8000-000000000201', '5e5e5e5e-0000-4000-8000-000000000001',
        '5e5e5e5e-0000-4000-8000-0000000000aa', '2026-10-21T22:00:00+05:30', 'sleep', 2,
        'Synthetic note: woke several times.', 'typed', 'original')
on conflict (id) do nothing;
