import { CognitiveActivityType } from '../types/sneha';
import { PatientProfile } from '../types/sneha';
import { contentRef, ContentExclusion, excludedRefs } from '../domain/contentExclusion';
import { MemoryRecord, usableForActivities } from '../domain/memoryBank';
import { CULTURAL_STORIES, OBJECT_ITEMS } from '../data/culturalStories';
import { SEQUENCES } from '../components/activities/PatternSequence';

/**
 * The items each activity can show today (after exclusions and the day's level), in their default
 * order, and how many one session uses. Shared by the Today's Plan card; the activities build the
 * same lists. Personalised ordering is applied on top (domain/itemHistory.ts).
 */
export interface ActivityPool {
  ids: string[];
  perSession: number;
  keyOf?: (contentId: string) => string;
}

export function activityPools(
  profile: PatientProfile, memoryBank: MemoryRecord[], exclusions: ContentExclusion[], levels: Record<CognitiveActivityType, number>
): Record<CognitiveActivityType, ActivityPool> {
  const excluded = excludedRefs(exclusions, profile.id);
  const photoIds = [
    ...usableForActivities(memoryBank, profile.id).filter(m => m.media_id).map(m => m.id),
    ...(profile.familyMembers ?? []).filter(f => f.photoMediaId || f.photoUrl).map(f => f.id)
  ].filter((id, i, all) => all.indexOf(id) === i);
  const patternLevel = levels.pattern_sequence || 1;
  const routine = profile.routine ?? [];
  return {
    photo_recall: { ids: photoIds, perSession: 1 },
    object_recognition: { ids: OBJECT_ITEMS.filter(i => !excluded.has(contentRef.object(i.id))).map(i => i.id), perSession: 3 },
    pattern_sequence: {
      ids: SEQUENCES.filter(s => s.difficulty <= patternLevel && !excluded.has(contentRef.pattern(s.id)))
        .sort((a, b) => Number(b.difficulty === patternLevel) - Number(a.difficulty === patternLevel)).map(s => s.id),
      perSession: 2
    },
    story_recall: {
      ids: CULTURAL_STORIES.filter(s => !excluded.has(contentRef.story(s.id))).map(s => s.id), perSession: 1,
      keyOf: id => id.split('#')[0]
    },
    routine_recall: { ids: routine.length >= 2 ? routine.slice(1).map(r => r.id) : [], perSession: Math.max(1, routine.length - 1) }
  };
}
