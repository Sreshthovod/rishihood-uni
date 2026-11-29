# SNEHA report calculations

Implementation: `src/domain/metrics.ts`. Tests with hand-computed fixtures: `src/domain/metrics.test.ts`.

## What SNEHA does and does not calculate

SNEHA reports **descriptive statistics of recorded activity**. It does **not** produce a cognitive score, a "vitality" index, a risk rating, "normal/intact" labels, benchmarks, or a diagnosis. No validated clinical instrument is implemented.

A validated scoring method would require, at minimum:
- a licensed, published instrument;
- a validated translation and cultural adaptation for each language offered (the CST India adaptation found that substantial modifications were needed);
- standard administration rules and trained administrators;
- normative data for the target population;
- clinical governance and sign-off;
- regulatory review if the output is used for diagnosis.

None of these exist in SNEHA today. Until they do, do not add a composite score.

## Data classes

| Class | Examples | Source |
|---|---|---|
| Measured | sessions, attempts, caregiver notes | `ActivityLog` (`src/domain/activityLog.ts`), caregiver input |
| Calculated | the rates and medians below | `computeMetrics()` |
| Interpretation | AI or template text (future report workflow) | must link to evidence |
| Caregiver-confirmed | claims a caregiver verified (future) | report review workflow |

## Inputs and filters

- `activity_sessions` and `activity_attempts` for **one patient id**. The demo patient has its own id, so demo data never mixes with a real patient.
- Optional filters: inclusive local date range (`from`/`to`, YYYY-MM-DD), activity type, difficulty.
- Day boundaries use the patient time zone. The default is `Asia/Kolkata`; a per-patient value arrives with the backend profile.

## Definitions

An **item** is one question within a session, identified by `(session_id, item_index)`. It can have several attempts (`attempt_no` 1, 2, …).
Each item carries the **difficulty** at which it was shown, because the level can change within a session. The difficulty filter applies per item; with a filter set, sessions are counted only if they contain matching items.

Recording (`src/domain/sessionRecorder.ts`) stores every attempt, right or wrong, together with hints and tap/voice input. An item still on screen when the patient leaves is stored as one `abandoned` attempt. A session is stored only once something happens, so opening an activity and closing it immediately leaves no record. Sessions found still open when the app starts were cut short by a reload or a closed app; they are closed as `interrupted` at their last answer.

- **Response:** an attempt with outcome `correct`, `incorrect` or `unscorable` (answered, with no single right answer). `skipped`, `timeout`, `recognition_failed` (speech not understood) and `abandoned` are not responses, and are never counted as wrong.
- **Excluded from accuracy, counted separately:**
  - items whose first response was `unscorable`;
  - items whose first answer was given with caregiver help (`caregiver_assisted`);
  - items whose first try was not understood.
- **Accuracy-eligible item:** the item's first attempt is a valid response, meaning all of:
  - it is a response;
  - `response_ms ≥ 200` (faster responses count as implausible);
  - it is not a voice answer with `asr_confidence < 0.5` (uncertain recognition).

| Metric | Formula | Minimum to show a value |
|---|---|---|
| Sessions started | count of sessions | — (count) |
| Sessions completed | sessions with `end_reason = completed` | — (count) |
| Completion rate | completed ÷ sessions that ended normally (`completed`, `abandoned`, `timeout`); open, `interrupted` and `technical_error` sessions are excluded | 3 sessions |
| Items presented / answered / skipped / timed out / left unanswered | counts of items | — (count) |
| Response rate | items with ≥ 1 response ÷ items presented | 5 items |
| First-attempt accuracy | eligible items whose first attempt is correct ÷ eligible items | 5 eligible items |
| Eventual accuracy | eligible items with any correct attempt ÷ eligible items | 5 eligible items |
| Assistance rate | eligible items with any `hints_used > 0` ÷ eligible items | 5 eligible items |
| Median response time | median `response_ms` of first-attempt-correct eligible items; values > 120 000 ms are excluded and counted | 5 values |
| Change vs. own baseline | (first-attempt accuracy in current window − in baseline window) × 100, in percentage points | both windows ≥ 3 sessions and ≥ 15 eligible items, and the windows must not overlap |

Baseline windows are computed **per activity and difficulty**:
- The baseline window is the first 14 local days starting from the first session.
- The current window is the 14 days ending on the report date.

## Exclusions

- Sessions with `end_reason = technical_error` and all their items are excluded everywhere. They are counted separately.
- Open and `interrupted` sessions count as started, and their answers are used, but they are left out of the completion denominator. An app reload is not the patient's choice to stop.
- Implausible and low-confidence first attempts are counted (`excludedImplausible`, `excludedLowConfidence`) and left out of accuracy.
- Data recorded before this model (the "legacy" log, which kept only correct answers) is not used.

## Missing data

Every metric returns `{ value, numerator, denominator, minimum, status }`:
- `no_data`: denominator is 0. `value` is `null` and the UI shows "No data".
- `insufficient_data`: below the minimum. `value` is `null` and the UI shows "Not enough data (n of minimum needed)".
- `calculated`: `value` is shown with its numerator and denominator.

No default or placeholder number is ever substituted.

## Storage

Raw records are stored in IndexedDB (Dexie, `src/data/repo/`). The five activities write through `useActivityRecorder`. The older "legacy" logs (correct answers only) are still written for the current adaptation engine and are never used in reports.
