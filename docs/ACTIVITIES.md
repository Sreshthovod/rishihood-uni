# Activity library and session recording

Code:
- `src/domain/activityLibrary.ts`: definitions
- `src/domain/sessionRecorder.ts`: recording
- `src/domain/dailyPlan.ts`: today's plan
- `src/components/activities/ActivityControls.tsx`: patient controls
- `src/fixtures/journey.ts`: synthetic Day 0 → Day 2 fixture

## Library (version 1, all `prototype`: no content has been culturally or clinically reviewed)
| Activity | Scoring | Content source | Help available |
|---|---|---|---|
| Guided Conversation | mixed: open questions not scored; one story question scored | built-in | repeat, sample answers, caregiver |
| Photo & Memory Recall | objective | family photos and confirmed photo memories | repeat, hint, skip, break, caregiver |
| Traditional Object Recognition | objective | built-in library | same |
| Pattern & Sound Memory Sequence | objective | built-in library | same |
| Cultural Story Reminiscence | objective | built-in library | same |
| Daily Routine Orientation | objective | the patient's routine | same |

Definitions are versioned and frozen once used; a change means a new version. Sessions store `activity_version`, and attempts store `content_version`.

## What is recorded for every question
- **What was shown:** the item, its content version and the planned level.
- **Outcome**, one of:
  - `correct` or `incorrect` (objectively scorable only);
  - `unscorable`: answered, but there is no single right answer;
  - `recognition_failed`: speech not understood;
  - `skipped` or `timeout`;
  - `abandoned`: on screen when the patient left.
- **Timing:** response time, excluding breaks.
- **Help and context:** retries, hints, caregiver help, tap or voice, speech-recognition confidence when the browser provides it, whether the device was offline, and timestamps.

**Never counted as wrong:** recognition failures, skips, timeouts, answers given with caregiver help, and unscorable answers. All of these are excluded from accuracy and shown as their own counts (see REPORT_CALCULATIONS.md).

## Patient controls
Every game has these controls: repeat, gentle hint, **Skip this one**, **Caregiver helping?**, **Take a break**, and Back (stop). There is no countdown, no streak and no leaderboard.

Exception: the guided conversation moves on after 30 seconds with no answer. This behaviour existed before; it is now recorded as `timeout`, not as a wrong answer.

## Recovery and idempotency
- Each answer is saved as it happens, so a reload loses at most the question on screen.
- Reopening the same activity within 30 minutes of a reload continues the same session.
- Sessions idle for longer are closed as `interrupted`, with the detail `app_closed_or_reloaded`.
- Saving the same record twice (a retry) never creates a duplicate, locally or on the server.
- Start-up migrations are safe when the app starts twice at once (React StrictMode); this was a real failure, found in the browser and fixed.

## Today's plan
The plan builder (`basic-availability-v1`) is deterministic:
1. It always starts with the guided conversation.
2. It then adds up to three games that the patient's own data supports, least recently played first.
3. Each choice comes with a reason.
4. It lists what is not available and why (for example, photo recall needs a real photo).

It does not yet adapt to tiredness or performance; that is Prompt 7.

## Synthetic journey
`src/fixtures/journey.ts` drives the real recorder through Day 0 (onboarding), Day 1 and Day 2 with a fake clock. Tests then check that:
- the records survive storage;
- the analytics match hand-calculated totals;
- the Day-3 plan follows from the recorded history.

No metric is ever written directly.

## Known limits
- The five games still also write the older correct-answers-only log, which the current difficulty adjustment reads. It is not used in reports, and Prompt 7 replaces that adjustment.
- The story question in the guided session shows only two options. When the right answer is not among them, the answer is recorded as unscorable.
- Speech-recognition confidence is recorded when available; the browser speech API often does not provide it.
