# Backend setup (Supabase + Vercel)

These steps need the project owner's accounts. Keys go into environment variables only. Never paste them into code, chat or commits.

## 1. Supabase project
1. Create a project at supabase.com and choose the region **South Asia (Mumbai) – ap-south-1**.
2. Authentication → Providers → Email: enable email + password, and keep **Confirm email** on.
3. Authentication → Policies: set the minimum password length to **8** or more.
4. Authentication → URL Configuration: set **Site URL** to the deployed Vercel URL. Add `http://127.0.0.1:5175` to **Redirect URLs** for local testing.
5. Apply the schema, after reviewing `supabase/migrations/0001_init.sql`:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
6. Project Settings → API: note the **Project URL**, the **anon** key and the **service_role** key.

## 2. Vercel project
1. Import the repository in Vercel. The framework is detected as Vite; `vercel.json` sets the build and the Mumbai (`bom1`) function region.
2. Project → Settings → Environment Variables:

   | Name | Value | Environments |
   |---|---|---|
   | `VITE_SUPABASE_URL` | Project URL | all |
   | `VITE_SUPABASE_ANON_KEY` | anon key | all |
   | `SUPABASE_URL` | Project URL | all |
   | `SUPABASE_SERVICE_ROLE_KEY` | service_role key | **Production and Preview only; mark as Sensitive** |

   Never give the service-role key a `VITE_` prefix: Vite would bundle it into the public app.

## 3. Local development
- `cp .env.example .env.local` and fill it in. `.env.local` is git-ignored.
- `npm run dev` serves the app only. To run `/api` locally as well, use `npx vercel dev` (it reads the same variables).

## What works after setup
- Caregivers can create an account and sign in (Caregiver Setup → Caregiver Account).
- `/api/me`, `/api/patients`, `/api/patients/:id`, `/api/sync/push` and `/api/sync/pull` are live, with authentication, care-team authorization, validation and audit logging.
- Signed-in caregivers' records upload and download automatically (see [OFFLINE_SYNC.md](OFFLINE_SYNC.md)); photos, plans, reports and the question bank stay on the device.
- Report workflow: `/api/reports`, `/api/reports/:id`, `/api/reports/:id/actions`, `/api/reports/:id/export` and `/api/reports/draft` (see [REPORT_WORKFLOW.md](REPORT_WORKFLOW.md)).
- Voice conversation (see [VOICE_CONVERSATION.md](VOICE_CONVERSATION.md)): run `supabase/migrations/0003_conversation_turns.sql` in the Supabase SQL editor (until then, transcripts stay on the device and sync shows them as waiting), and keep `GEMINI_API_KEY` set. Enable **billing** on the Google project for daily use: on 2026-10-23 the free tier allowed only 10 lite voice clips a day. Optional: `GEMINI_VOICE_MODELS`, `GEMINI_TTS_MODEL`, `GEMINI_TTS_VOICE`.
- Optional Gemini drafting: set `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`) in Vercel's server environment variables. Without it, reports are worded by fixed rules.

## Verification checklist (to run once the projects exist)
- [ ] Sign up, confirm the email, sign in, sign out.
- [ ] `GET /api/me` with the signed-in token returns the user and an empty patient list.
- [ ] Row-level security: with only the anon key, `select * from patients` returns no rows.
- [ ] Push the same batch twice: the second response reports `duplicate` for every item.
- [ ] With `GEMINI_API_KEY` set, a report requested with the language model shows "AI-assisted draft" and its model id; with a wrong key it falls back to fixed rules and says why.
- [ ] Report actions: review, revise, approve and export round-trip through Supabase, and a stale `base_updated_at` answers 409.
