# Adaptive next-day plan (`adapt-v1`)

Code: `src/domain/adaptation.ts` (rules), `src/domain/difficultyState.ts` (once-a-day levels),
`src/data/repo/planRepository.ts` (stored plans), shown in `components/caregiver/TodayPlanCard.tsx`.

The plan is **deterministic and rule-based**. No language model is involved. Identical inputs
always give an identical plan. Every plan records the algorithm, its configuration, the ids of
the sessions and caregiver notes it used, and a plain-language reason for every decision.
It describes activity practice only and is **not a medical assessment**. It never says "decline".

## Levels (per activity, 1–3)

Only *comparable* practice counts: same activity, same activity version, same language and
same level, over the 14 days before today (today's own sessions are excluded). It must also
not have been cut short by closing or reloading the app.

| Condition | Result |
|---|---|
| Fewer than 10 scored answers, fewer than 2 sessions, or fewer than 2 different days | Level stays the same |
| First-try accuracy ≥ 85%, help used on ≤ 20% of answers, and no caregiver note saying today is affected or unclear | One level harder |
| First-try accuracy ≤ 50% | One level easier |
| Anything else | Level stays the same |

- Levels move at most one step per activity per day. The first plan of a day fixes the decision.
  A plan rebuilt later that day reuses it, so opening the app twice never moves a level twice.
- These answers are not counted as wrong (see `REPORT_CALCULATIONS.md`): speech-recognition
  failures, skips, timeouts, caregiver-assisted answers and interrupted sessions.
- Levels were previously changed after every single answer, and that has been removed.
  The last level saved by the old code is only the starting point for a patient with no plans yet.

## Caregiver context ("Tell SNEHA")

Each note now has an **effect on today's activities**: Not sure, Not affecting, A little or A lot.
It also records an ISO `observed_at`. Notes from the last 24 hours are used. The strongest one wins.

| Context | Effect on today |
|---|---|
| No note in 24 h | Shown as **unknown** (never "fine"); levels follow the table above |
| Not affecting | As above |
| Not sure | No level increase today |
| A little | No increase; one level easier **for today only**; 2 games instead of 3; breaks and early help offered |
| A lot | Rest suggested: the guided conversation only |

Easing for today never changes the stored level. A step down for low accuracy still applies.

## Other rules

- **Variety:** least recently played first. An activity left early in its last two sessions is offered after the others.
- **Availability:** an activity needs the patient's own data (photos, routine steps) or built-in items that have not been removed for this patient.
- **Speech recognition:** if at least 30% of 5 or more spoken answers were not understood, a *technical* note is shown. It suggests the on-screen buttons and is explicitly not a sign of change.

## Storage and sync

Plans are stored in IndexedDB (`plans` table, Dexie version 3), one row for each distinct plan
of a day, with the id `plan:<patient>:<date>:<note ids>`. The first row is never overwritten.
On the server, the matching `session_plans` table (migration 0002) is immutable. A note's
`effect` maps to the server's `observations.severity`. Plans and notes are not yet synced;
that happens with the sync engine (Prompt 10).

## Tests

`adaptation.test.ts` (21 tests) and `difficultyState.test.ts` (4 tests) cover:

- high, low and mixed performance;
- insufficient data and a single day of practice;
- caregiver help;
- other language, version or level;
- interrupted and missing sessions;
- the window boundaries;
- each context state and stale or undated notes;
- speech-recognition failures;
- content exclusions;
- leaving early;
- the level range;
- determinism;
- other patients;
- duplicate plan generation and a later note on the same day.

The plan repository tests cover concurrent duplicate saves.
Mutation checks confirmed that the two-day rule, the help limit, the context block, interrupted-session exclusion and the speech-recognition note are each caught by a test.
