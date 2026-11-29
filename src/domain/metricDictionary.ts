import { METRIC_RULES } from './metrics';
import { EvidenceSource } from './evidenceTimeline';

/** Definition of every number shown on the analytics screen. Kept in sync with docs/ANALYTICS.md by a test. */
export interface MetricDefinition {
  key: string;
  label: string;
  source: EvidenceSource;
  formula: string;
  notes: string;
}

const min = METRIC_RULES.MIN_ITEMS_FOR_RATE;

export const METRIC_DICTIONARY: MetricDefinition[] = [
  {
    key: 'sessions', label: 'Sessions', source: 'measured',
    formula: 'Count of recorded activity sessions that started in the date range (patient time zone).',
    notes: 'A session saved twice counts once.'
  },
  {
    key: 'coverage', label: 'Days with activity', source: 'calculated',
    formula: 'Days in the range with at least one session ÷ days in the range.',
    notes: 'Days without sessions are shown as gaps, not as zero results.'
  },
  {
    key: 'completion', label: 'Completion rate', source: 'calculated',
    formula: 'Completed sessions ÷ sessions that ended (completed, left early or ended after no answer).',
    notes: `Sessions cut short by closing the app, still open, or with a technical problem are left out. Shown from ${METRIC_RULES.MIN_SESSIONS_FOR_RATE} ended sessions.`
  },
  {
    key: 'items', label: 'Questions shown / answered / skipped', source: 'measured',
    formula: 'Counts of questions (items) shown, answered (right, wrong or open answer) and skipped.',
    notes: 'Not understood by speech recognition, no answer in time and left on screen are counted separately and never as wrong.'
  },
  {
    key: 'first_attempt_accuracy', label: 'Right first time', source: 'calculated',
    formula: 'Scored questions answered right on the first try ÷ scored questions.',
    notes: `Only for activities with objective, versioned scoring. Scored questions exclude caregiver-assisted answers, taps under ${METRIC_RULES.MIN_PLAUSIBLE_RESPONSE_MS} ms and voice answers below ${METRIC_RULES.MIN_ASR_CONFIDENCE} recognition confidence. Shown from ${min} scored questions.`
  },
  {
    key: 'assistance', label: 'Hints used', source: 'calculated',
    formula: 'Scored questions where a hint was used ÷ scored questions.',
    notes: `Shown from ${min} scored questions. Answers given with caregiver help are counted separately.`
  },
  {
    key: 'median_response', label: 'Median response time', source: 'calculated',
    formula: 'Middle value of response times of first answers that were right.',
    notes: `Break time is excluded. Times over ${METRIC_RULES.MAX_RESPONSE_MS_FOR_MEDIAN / 1000} s are left out of the median. Shown from ${min} times; the distribution shows the same times.`
  },
  {
    key: 'session_duration', label: 'Median session length', source: 'calculated',
    formula: 'Middle value of (end − start) for completed sessions.',
    notes: `Wall-clock time, breaks included. Shown from ${METRIC_RULES.MIN_SESSIONS_FOR_RATE} completed sessions.`
  },
  {
    key: 'interruptions', label: 'Left early / cut short', source: 'measured',
    formula: 'Sessions the patient left early; sessions cut short by closing or reloading the app.',
    notes: 'Cut-short sessions are a technical matter and are not used for planning.'
  },
  {
    key: 'trend', label: 'Trend by setting', source: 'calculated',
    formula: 'Right first time per day, separately for each level, language and activity version.',
    notes: 'The line is broken wherever the setting changes, because results across a change are not comparable.'
  },
  {
    key: 'day_number', label: 'Day number', source: 'calculated',
    formula: 'Day 1 is the local day of the patient\'s first activity session; Day N is N − 1 calendar days later. Weeks are Day 1–7, Day 8–14, and so on.',
    notes: 'Days without practice keep their number and are shown as "no practice", never as zero results.'
  },
  {
    key: 'minutes_practised', label: 'Minutes practised', source: 'measured',
    formula: 'Sum of (end − start) of sessions that ended normally, were left early or ended after no answer, by start day.',
    notes: 'Breaks are included. Sessions cut short by closing the app, still open, or with a technical problem are left out.'
  },
  {
    key: 'caregiver_notes', label: 'Caregiver notes', source: 'caregiver_reported',
    formula: 'Notes entered in "Tell SNEHA", with the caregiver\'s own rating of the effect on activities.',
    notes: 'Reported by the caregiver; not measured by SNEHA.'
  },
  {
    key: 'plan_decisions', label: 'Plan decisions', source: 'calculated',
    formula: 'Daily plans and their recorded reasons (rules in docs/ADAPTATION.md).',
    notes: 'Calculated by fixed rules from the records above; no AI is involved.'
  }
];

export const SOURCE_LABELS: Record<EvidenceSource, string> = {
  measured: 'Measured activity result',
  caregiver_reported: 'Caregiver-reported observation',
  calculated: 'Calculated metric',
  transcribed: 'Transcribed conversation (may contain mistakes)'
};
