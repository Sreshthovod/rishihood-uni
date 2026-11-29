import { ActivityLog, RecordedActivityType } from '../domain/activityLog';
import { buildItemHistory, ItemHistory } from '../domain/itemHistory';
import { ACTIVITY_LABELS } from '../domain/metricFormat';
import { CULTURAL_STORIES, OBJECT_ITEMS } from '../data/culturalStories';
import { isAvoided, photoTopicRef } from '../shared/questions/context';
import { Topic } from '../shared/questions/types';

/**
 * What the patient found hard in any activity, as conversation topics: the next session's questions
 * (Gemini or rule-based) bring these up naturally. An item counts when its last assessed result was
 * "practice" (wrong, or right only with a clue or a second try; domain/itemHistory.ts). Skips, timeouts,
 * speech not understood and caregiver help never count.
 *
 * - Photo Recall (and the session's picture step, which records as Photo Recall): the person or memory.
 * - Routine Recall: the routine step.
 * - Object Recognition and Story Recall: the built-in object or story, as an extra topic.
 * - Pattern Sequence is left out: numbers and shapes are not something to chat about.
 * Notes are built from counts only; no free text and no record ids leave the device beyond topic refs.
 */

export interface PracticeSummary {
  /** Topic refs to practise, most recent first (at most 20). */
  practiceRefs: string[];
  /** Why, from counts: "Photo Recall: needed practice on 2 of the last 3 days". */
  notes: { ref: string; note: string }[];
  /** Topics for built-in items (objects, stories) that are not among the caregiver's topics. */
  extraTopics: Topic[];
}

export const MAX_PRACTICE_TOPICS = 20;
/** How many recent assessed days a note looks at. */
const NOTE_DAYS = 3;

interface Found { ref: string; activity: RecordedActivityType; history: ItemHistory; topic?: Topic }

function note(f: Found): string {
  const assessed = f.history.days.filter(d => d.result !== 'neutral').slice(-NOTE_DAYS);
  const practice = assessed.filter(d => d.result === 'practice').length;
  return `${ACTIVITY_LABELS[f.activity]}: needed practice on ${practice} of the last ${assessed.length} day${assessed.length === 1 ? '' : 's'}`;
}

export function practiceTopics(input: {
  log: ActivityLog;
  patientId: string;
  timeZone: string;
  /** The caregiver's topics (shared/questions/context.ts collectTopics). */
  topics: Topic[];
  topicsToAvoid: string[];
}): PracticeSummary {
  const { log, patientId, timeZone, topics, topicsToAvoid } = input;
  const known = new Set(topics.map(t => t.ref));
  const history = (activityType: RecordedActivityType, keyOf?: (id: string) => string) =>
    [...buildItemHistory(log, { patientId, timeZone, activityType, keyOf }).values()].filter(h => h.lastResult === 'practice');

  const found: Found[] = [];
  for (const h of history('photo_recall')) {
    const ref = photoTopicRef(h.key, topics);
    if (ref) found.push({ ref, activity: 'photo_recall', history: h });
  }
  for (const h of history('routine_recall')) {
    if (known.has(`routine:${h.key}`)) found.push({ ref: `routine:${h.key}`, activity: 'routine_recall', history: h });
  }
  for (const h of history('object_recognition')) {
    const item = OBJECT_ITEMS.find(o => o.id === h.key);
    if (item) found.push({ ref: `object:${item.id}`, activity: 'object_recognition', history: h, topic: { ref: `object:${item.id}`, kind: 'object', label: item.name, detail: item.category } });
  }
  for (const h of history('story_recall', id => id.split('#')[0])) {
    const story = CULTURAL_STORIES.find(s => s.id === h.key);
    if (story) found.push({ ref: `story:${story.id}`, activity: 'story_recall', history: h, topic: { ref: `story:${story.id}`, kind: 'story', label: story.title, detail: story.regionHint } });
  }

  const usable = found
    .filter(f => !f.topic || !isAvoided(`${f.topic.label} ${f.topic.detail}`, topicsToAvoid))
    .sort((a, b) => (b.history.lastAssessedDay ?? '').localeCompare(a.history.lastAssessedDay ?? '') || a.ref.localeCompare(b.ref))
    .filter((f, i, all) => all.findIndex(x => x.ref === f.ref) === i)
    .slice(0, MAX_PRACTICE_TOPICS);

  return {
    practiceRefs: usable.map(f => f.ref),
    notes: usable.map(f => ({ ref: f.ref, note: note(f) })),
    extraTopics: usable.flatMap(f => (f.topic && !known.has(f.ref) ? [f.topic] : []))
  };
}
