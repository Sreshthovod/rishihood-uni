# Analytics and Evidence Timeline

Where: Caregiver Portal → **Cognitive Stats** (`components/caregiver/AnalyticsPanel.tsx`, `EvidenceTimeline.tsx`).
Code: `src/domain/analytics.ts`, `src/domain/evidenceTimeline.ts`, `src/domain/metricDictionary.ts`.
All of it uses the same calculation rules as reports (`src/domain/metrics.ts`, `REPORT_CALCULATIONS.md`).

## Principles

- Every number is computed from recorded sessions, attempts, caregiver notes and stored plans. Nothing is hardcoded or estimated.
- **One filter row**: date range in the patient's time zone, plus an activity. It applies to every card, chart and table, and to the timeline.
- **Missing stays missing.** A rate below its minimum sample shows "Not enough data (n of m needed)". A day without sessions is an empty slot. Neither is ever shown as 0%.
- Every rate shows its numerator and denominator.
- Accuracy is shown **only for activities with objective, versioned scoring**. The guided conversation shows "Not scored (open answers)".
- Accuracy is not combined across activities.
- Trends are drawn **per level, language and activity version**. The line breaks at a change, and a dashed marker explains what changed.
- Duplicate records (the same id saved twice) count once.
- Every item is labelled with its source:
  - **Measured activity result**
  - **Caregiver-reported observation**
  - **Calculated metric**
  - **AI-generated summary**: not used on this screen. It will come with the report workflow in Prompt 9.
- There is **no** combined "cognitive score", validated benchmark, dementia stage or decline alert.

## Data dictionary

The same definitions appear in the app under "How each number is calculated". A test checks that every metric in `metricDictionary.ts` is listed here.

### Sessions
- **Source:** measured
- **Formula:** count of recorded activity sessions that started in the date range, in the patient's time zone.
- **Notes:** a session saved twice counts once.

### Days with activity
- **Source:** calculated
- **Formula:** days with at least one session ÷ days in the range.
- **Notes:** days without sessions are gaps, not zero results.

### Completion rate
- **Source:** calculated
- **Formula:** completed sessions ÷ sessions that ended (completed, left early, or ended after no answer).
- **Notes:** sessions cut short by closing the app, still open, or with a technical problem are left out. Shown from 3 ended sessions.

### Questions shown / answered / skipped
- **Source:** measured
- **Formula:** count of questions (items) shown, answered (right, wrong or open answer) and skipped.
- **Notes:** these are counted separately and never as wrong: not understood by speech recognition, no answer in time, and left on screen.

### Right first time
- **Source:** calculated
- **Formula:** scored questions answered right on the first try ÷ scored questions.
- **Notes:** only for activities with objective, versioned scoring. Scored questions exclude:
  - caregiver-assisted answers;
  - taps under 200 ms;
  - voice answers below 0.5 recognition confidence.

  Shown from 5 scored questions.

### Hints used
- **Source:** calculated
- **Formula:** scored questions where a hint was used ÷ scored questions.
- **Notes:** shown from 5 scored questions. Caregiver help is counted separately.

### Median response time
- **Source:** calculated
- **Formula:** middle value of the response times of first answers that were right.
- **Notes:** break time is excluded, and times over 120 s are left out. Shown from 5 times.

### Response-time distribution
- **Source:** measured
- **Formula:** the same times as the median, counted in bands: under 2 s, 2–5 s, 5–10 s, 10–20 s, and 20 s – 2 min.
- **Notes:** the band counts add up to the median's n.

### Median session length
- **Source:** calculated
- **Formula:** middle value of (end − start) for completed sessions.
- **Notes:** wall-clock time, breaks included. Shown from 3 completed sessions.

### Left early / cut short
- **Source:** measured
- **Formula:** count of sessions the patient left early, and of sessions cut short by closing or reloading the app.
- **Notes:** cut-short sessions are a technical matter and are not used for planning.

### Trend by setting
- **Source:** calculated
- **Formula:** right first time per day, separately for each level, language and activity version.
- **Notes:** the line breaks wherever the setting changes. Days under 5 scored answers are not plotted, and the chart says how many were left out.

### Day number
- **Source:** calculated
- **Formula:** Day 1 is the local day (patient's time zone) of the patient's first activity session; Day N is N − 1 calendar days later. Weeks are Day 1–7, Day 8–14, and so on.
- **Notes:** days without practice keep their number and are shown as "no practice", never as zero results.

### Minutes practised
- **Source:** measured
- **Formula:** sum of (end − start) of sessions that ended normally, were left early or ended after no answer, counted on their start day.
- **Notes:** breaks are included. Sessions cut short by closing the app, still open, or with a technical problem are left out.

### Caregiver notes
- **Source:** caregiver-reported
- **Formula:** notes entered in "Tell SNEHA", with the caregiver's own rating of the effect on activities.
- **Notes:** older notes without a recorded time are counted but not placed on the timeline.

### Plan decisions
- **Source:** calculated
- **Formula:** daily plans and their recorded reasons. The rules are in [ADAPTATION.md](ADAPTATION.md).
- **Notes:** fixed rules; no AI is involved.

## Day-by-day progress

At the top of Cognitive Stats (`src/components/caregiver/DayByDayProgress.tsx`, calculations in `src/domain/dayProgress.ts`):

- **Overall** cards from Day 1 to today: days practised, sessions completed, questions answered, right first time, hints used, median response.
- **One week at a time** (◀ ▶; opens on the current week):
  - *Right first time each day*: a filled dot with the % from 5 scored answers; a hollow dot with "3 of 4" below that; nothing on days without scored games; a dashed line where a level, language or version changed.
  - *Practice each day*: questions per day, split into right first time, other answers and no answer (skipped, not understood, no answer in time).
  - A table with one row per day (Day, date, activities and level, sessions done, minutes, answered, right first time, hints, median time, no answer), a week total, and a per-activity breakdown when a row is opened.
- All values come from `computeMetrics`, with the same rules as above. Week totals and the overall are counted from the records, never by averaging daily percentages.
- The mix of activities and levels differs between days, which the screen says. There is no "improving" or "declining" wording.

## Evidence Timeline

The timeline is one list, newest first, with filters for each kind of entry:

- **Activity session** (measured):
  - outcome;
  - level, language and version;
  - questions shown and answered;
  - scored answers right first time;
  - skips, recognition failures and caregiver help.
- **Caregiver note** (caregiver-reported): category and the stated effect on activities. The categories are:
  - sleep
  - fatigue
  - mood
  - discomfort or illness
  - significant event
  - routine change
  - medication
  - environment
  - family visit
  - general
- **Plan decision** (calculated): session length, context, every level change or easing with its reason, and technical notes.

## Sync mapping

The client's `routine` category becomes `routine_change` on the server. The server table also allows `discomfort_illness` and `event`. A note's effect is stored as `severity`. Sync is wired up in Prompt 10.

## Tests

`src/domain/analytics.test.ts` covers:

- empty periods;
- time-zone day boundaries and month ends;
- duplicate records;
- skips;
- trend splits on level, language and version;
- unscored activities;
- outlier and implausible timings;
- session length and its denominator;
- consistent activity filtering;
- other patients;
- timeline joining and filters;
- the dictionary-to-docs check.

It also compares daily chart totals against what the synthetic fixture holds in IndexedDB.

`src/domain/dayProgress.test.ts` covers Day 1 in the patient's time zone, gaps, weeks, small days (counts without a %), outcomes that are never wrong, caregiver help, duplicates, other patients, technical problems, setting changes, minutes, overall totals, and Day 1–2 of the synthetic fixture.
