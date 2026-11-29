import { RecordedActivityType } from './activityLog.js';
import { MetricValue } from './metrics.js';

export const ACTIVITY_LABELS: Record<RecordedActivityType, string> = {
  conversation: 'Guided Conversation',
  photo_recall: 'Photo & Memory Recall',
  story_recall: 'Cultural Story Reminiscence',
  routine_recall: 'Daily Routine Orientation',
  object_recognition: 'Traditional Object Recognition',
  pattern_sequence: 'Pattern & Sound Memory Sequence'
};

/** "71% (5/7)", or the reason a rate is not shown. Never invents a value. */
export function formatRate(m: MetricValue): string {
  if (m.status === 'no_data') return 'No data';
  if (m.status === 'insufficient_data') return `Not enough data (${m.denominator} of ${m.minimum} needed)`;
  return `${Math.round((m.value as number) * 100)}% (${m.numerator}/${m.denominator})`;
}

export function formatMedianMs(m: MetricValue): string {
  if (m.status === 'no_data') return 'No data';
  if (m.status === 'insufficient_data') return `Not enough data (${m.denominator} of ${m.minimum} needed)`;
  return `${((m.value as number) / 1000).toFixed(1)} s (n=${m.denominator})`;
}

export function formatPercentagePoints(delta: number): string {
  const rounded = Math.round(delta);
  return `${rounded > 0 ? '+' : ''}${rounded} pp`;
}
