import { PlanInput } from '../domain/dailyPlan';
import { usableForActivities, MemoryRecord } from '../domain/memoryBank';
import { contentRef, ContentExclusion, excludedRefs } from '../domain/contentExclusion';
import { CULTURAL_STORIES, OBJECT_ITEMS } from '../data/culturalStories';
import { SEQUENCES } from '../components/activities/PatternSequence';
import { PatientProfile } from '../types/sneha';

/** What the patient's own data and content exclusions make available to plan. */
export function planAvailability(
  profile: PatientProfile, memoryBank: MemoryRecord[], exclusions: ContentExclusion[]
): Pick<PlanInput, 'photoCount' | 'routineSteps' | 'availableBuiltIn'> {
  const excluded = excludedRefs(exclusions, profile.id);
  return {
    photoCount:
      (profile.familyMembers ?? []).filter(f => f.photoMediaId || f.photoUrl).length +
      usableForActivities(memoryBank, profile.id).filter(m => m.media_id).length,
    routineSteps: (profile.routine ?? []).length,
    availableBuiltIn: {
      object_recognition: OBJECT_ITEMS.filter(i => !excluded.has(contentRef.object(i.id))).length,
      pattern_sequence: SEQUENCES.filter(p => !excluded.has(contentRef.pattern(p.id))).length,
      story_recall: CULTURAL_STORIES.filter(s => !excluded.has(contentRef.story(s.id))).length
    }
  };
}
