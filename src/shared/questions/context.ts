import { MemoryRecord, usableForActivities } from '../../domain/memoryBank.js';
import type { PatientProfile } from '../../types/sneha.js';
import { QUESTION_LANGUAGES, QuestionContext, QuestionLanguage, Topic } from './types.js';

const short = (s: string | undefined, n = 160) => (s ?? '').trim().replace(/\s+/g, ' ').slice(0, n);

/** True when a topic touches something the caregiver asked SNEHA not to bring up. */
export function isAvoided(text: string, topicsToAvoid: string[]): boolean {
  const t = text.toLowerCase();
  return topicsToAvoid.some(a => {
    const w = a.trim().toLowerCase();
    return w.length >= 3 && t.includes(w);
  });
}

/**
 * Everything a question may be about, from the caregiver's own entries. Only caregiver-confirmed,
 * non-excluded memories are used; topics touching "things to avoid" are left out entirely.
 */
export function collectTopics(profile: PatientProfile, memoryBank: MemoryRecord[]): Topic[] {
  const avoid = profile.topicsToAvoid ?? [];
  const topics: Topic[] = [];
  const add = (t: Topic) => { if (t.label.trim() && !isAvoided(`${t.label} ${t.detail}`, avoid)) topics.push({ ...t, label: short(t.label, 80), detail: short(t.detail) }); };

  for (const f of profile.familyMembers ?? []) {
    add({ ref: `family:${f.id}`, kind: 'family', label: f.nickname || f.name, detail: [f.relation, f.location, f.favoriteSharedMemory].filter(Boolean).join('; ') });
  }
  if (profile.hometown) add({ ref: 'place:hometown', kind: 'place', label: profile.hometown, detail: 'hometown' });
  if (profile.pastProfession) add({ ref: 'work:profession', kind: 'work', label: profile.pastProfession, detail: 'past work' });
  profile.favoriteFestivals?.forEach((x, i) => add({ ref: `festival:${i}`, kind: 'festival', label: x, detail: 'favourite festival' }));
  profile.favoriteFood?.forEach((x, i) => add({ ref: `food:${i}`, kind: 'food', label: x, detail: 'favourite food' }));
  profile.favoriteMusic?.forEach((x, i) => add({ ref: `music:${i}`, kind: 'music', label: x, detail: 'favourite music' }));
  profile.interests?.forEach((x, i) => add({ ref: `hobby:${i}`, kind: 'hobby', label: x, detail: 'interest' }));
  profile.nostalgicMemories?.forEach((x, i) => add({ ref: `memory:profile-${i}`, kind: 'memory', label: short(x, 80), detail: x }));
  for (const r of profile.routine ?? []) add({ ref: `routine:${r.id}`, kind: 'routine', label: r.activity, detail: r.time });
  for (const m of usableForActivities(memoryBank, profile.id)) {
    const isPerson = m.type === 'person' && m.person_name;
    add({
      ref: `memory:${m.id}`, kind: isPerson ? 'family' : m.type === 'place' ? 'place' : m.type === 'food' ? 'food' : m.type === 'music' ? 'music' : m.type === 'hobby' ? 'hobby' : 'memory',
      label: isPerson ? m.person_name! : m.title, detail: [m.relationship, m.description].filter(Boolean).join('; ')
    });
  }
  return topics;
}

export const toQuestionLanguage = (lang: string): QuestionLanguage =>
  (QUESTION_LANGUAGES as readonly string[]).includes(lang) ? (lang as QuestionLanguage) : 'en';

/** Maps a Photo Recall item id (memory id or family member id) to its topic ref. */
export const photoTopicRef = (itemId: string, topics: Topic[]) =>
  topics.find(t => t.ref === `family:${itemId}` || t.ref === `memory:${itemId}`)?.ref ?? null;

export function buildQuestionContext(input: {
  profile: PatientProfile;
  memoryBank: MemoryRecord[];
  practicePhotoIds: string[];
  recentRefs: string[];
  notUnderstoodRefs: string[];
  easierDay: boolean;
}): QuestionContext {
  const topics = collectTopics(input.profile, input.memoryBank);
  const known = new Set(topics.map(t => t.ref));
  return {
    language: toQuestionLanguage(input.profile.primaryLanguage),
    honorific: input.profile.honorific || input.profile.name,
    topics,
    topicsToAvoid: (input.profile.topicsToAvoid ?? []).map(t => t.trim()).filter(Boolean),
    practiceRefs: input.practicePhotoIds.map(id => photoTopicRef(id, topics)).filter((r): r is string => Boolean(r)),
    recentRefs: input.recentRefs.filter(r => known.has(r)),
    notUnderstoodRefs: input.notUnderstoodRefs.filter(r => known.has(r)),
    easierDay: input.easierDay
  };
}
