import { ActivityLog } from '../domain/activityLog';
import { ItemHistory, personaliseOrder } from '../domain/itemHistory';
import { localDayKey } from '../domain/metrics';
import { MemoryRecord, usableForActivities } from '../domain/memoryBank';
import { PatientProfile } from '../types/sneha';
import { rulePhotoQuestion } from '../shared/questions/rules';
import { PersonalQuestion, QuestionContext, questionUse } from '../shared/questions/types';

/**
 * The guided session's picture step (Patient Profile → stage 2): one of the caregiver's photos with a
 * natural question about the moment it shows. A person the patient got wrong before is first asked
 * about gently ("Who is with you in this picture?"); that answer is recorded as Photo Recall, so it
 * feeds the same spaced practice. Photos are never sent anywhere; only the caregiver's words are.
 */

export interface SessionPhoto {
  /** Family member id or Memory Bank record id (the Photo Recall content id). */
  id: string;
  /** Topic ref (family:<id> / memory:<id>). */
  ref: string;
  /** The person's name when the photo is of a person, else null. */
  name: string | null;
  relation: string;
  title: string;
  /** The caregiver's words about the moment (≤ 160 characters), sent to Gemini to write the question. */
  about: string;
  mediaId: string | null;
  photoUrl: string;
}

const short = (s: string, n = 160) => s.trim().replace(/\s+/g, ' ').slice(0, n);

/**
 * Caregiver photos usable in the session: confirmed Memory Bank records with a photo and family members
 * with a photo (the same photos Photo Recall uses), restricted to topics that are not to be avoided.
 */
export function sessionPhotoPool(profile: PatientProfile, memoryBank: MemoryRecord[], topicRefs: Set<string>): SessionPhoto[] {
  const memories = usableForActivities(memoryBank, profile.id).filter(m => m.media_id).map((m): SessionPhoto => ({
    id: m.id, ref: `memory:${m.id}`,
    name: m.type === 'person' && m.person_name ? m.person_name : null,
    relation: m.relationship ?? '', title: m.title,
    about: short([m.title, m.description, m.person_name && m.relationship ? `${m.person_name} (${m.relationship})` : m.person_name].filter(Boolean).join('; ')),
    mediaId: m.media_id ?? null, photoUrl: ''
  }));
  const family = (profile.familyMembers ?? []).filter(f => f.photoMediaId || f.photoUrl).map((f): SessionPhoto => ({
    id: f.id, ref: `family:${f.id}`, name: f.nickname || f.name, relation: f.relation, title: f.nickname || f.name,
    about: short([`${f.nickname || f.name} (${f.relation})`, f.favoriteSharedMemory, f.location].filter(Boolean).join('; ')),
    mediaId: f.photoMediaId ?? null, photoUrl: f.photoUrl
  }));
  return [...memories, ...family]
    .filter((p, i, all) => all.findIndex(x => x.id === p.id) === i)
    .filter(p => topicRefs.has(p.ref));
}

const practising = (h: ItemHistory | undefined) => h?.lastResult === 'practice';

/**
 * The session's order. A photo the patient got wrong or needed a clue for (in Photo Recall or an earlier
 * session) comes first in the very next session, even on the same day, most recent first; the rest follow
 * today's spaced order (domain/itemHistory.ts). On a harder day the spaced "easier" order is used as is
 * (familiar photos first).
 */
export function orderSessionPhotos(pool: SessionPhoto[], history: Map<string, ItemHistory>, today: string, easier: boolean): SessionPhoto[] {
  const byId = (id: string) => pool.find(p => p.id === id)!;
  if (easier) return personaliseOrder(pool.map(p => p.id), history, { today, count: 1, mode: 'easier' }).map(o => byId(o.id));
  const practised = pool.filter(p => practising(history.get(p.id)))
    .sort((a, b) => (history.get(b.id)!.lastAssessedDay ?? '').localeCompare(history.get(a.id)!.lastAssessedDay ?? ''));
  const rest = personaliseOrder(pool.filter(p => !practised.includes(p)).map(p => p.id), history, { today, count: 1, mode: 'standard' }).map(o => byId(o.id));
  return [...practised, ...rest];
}

/**
 * "Who is with you in this picture?" only for a person the patient is practising (last result wrong or
 * with a clue), only when there are other names to choose from, and never on a harder day.
 */
export function needsWhoStep(
  photo: SessionPhoto, pool: SessionPhoto[], history: Map<string, ItemHistory>, opts: { easier?: boolean; rightToday?: Set<string> } = {}
): boolean {
  return !opts.easier && !opts.rightToday?.has(photo.id) && photo.name !== null && practising(history.get(photo.id)) && whoChoices(photo, pool, 1).length >= 2;
}

/**
 * Photos recognised right first time today (Photo Recall or the session). Spaced practice counts a
 * day once, so without this a person named correctly this morning would be asked about again this afternoon.
 */
export function rightToday(log: ActivityLog, patientId: string, timeZone: string, today: string): Set<string> {
  const sessions = new Set(log.sessions.filter(x => x.patient_id === patientId && x.activity_type === 'photo_recall').map(x => x.id));
  return new Set(log.attempts
    .filter(a => sessions.has(a.session_id) && a.content_id && a.outcome === 'correct' && a.hints_used === 0 && !a.caregiver_assisted
      && localDayKey(a.responded_at, timeZone) === today)
    .map(a => a.content_id!));
}

/** The person's name plus 1, 2 or 3 other names from the caregiver's photos (Photo Recall level 1, 2, 3), alphabetical. */
export function whoChoices(photo: SessionPhoto, pool: SessionPhoto[], level: number): string[] {
  if (!photo.name) return [];
  const others = [...new Set(pool.filter(p => p.id !== photo.id && p.name && p.name !== photo.name).map(p => p.name!))]
    .sort()
    .slice(0, Math.min(3, Math.max(1, level)));
  return [photo.name, ...others].sort((a, b) => a.localeCompare(b));
}

/** The one choice a spoken answer clearly names, or null (then the patient is asked to tap). */
export function matchSpokenName(transcript: string, choices: string[]): string | null {
  const said = ` ${transcript.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  const hits = choices.filter(c => {
    const words = c.toLowerCase().split(/\s+/).filter(w => w.length >= 3);
    return words.length > 0 && words.some(w => said.includes(` ${w} `));
  });
  return hits.length === 1 ? hits[0] : null;
}

/** Gentle feedback after "Who is with you?". Never says the answer was wrong: it simply names the person. */
export function whoFeedback(lang: string, honorific: string, photo: SessionPhoto, right: boolean): string {
  const name = photo.name ?? photo.title;
  const rel = photo.relation.trim();
  switch (lang) {
    case 'hi': return `${right ? 'हाँ, ' : ''}${honorific}, यह ${name} हैं${rel ? ` — आपके ${rel}` : ''}।`;
    case 'as': return `${right ? 'হয়, ' : ''}${honorific}, এওঁ ${name}${rel ? ` — আপোনাৰ ${rel}` : ''}।`;
    case 'lus': return `${right ? 'Aw, ' : ''}${honorific}, hei hi ${name} a ni${rel ? ` — i ${rel}` : ''}.`;
    default: return `${right ? 'Yes — ' : ''}${right ? 'this' : 'This'} is ${name}${rel ? `, your ${rel}` : ''}.`;
  }
}

export function whoQuestion(lang: string, honorific: string): string {
  switch (lang) {
    case 'hi': return `${honorific}, इस तस्वीर में आपके साथ कौन है?`;
    case 'as': return `${honorific}, এই ছবিখনত আপোনাৰ লগত কোন আছে?`;
    case 'lus': return `${honorific}, he thlalakah hian tu nge i hnenah a awm?`;
    default: return `${honorific}, who is with you in this picture?`;
  }
}

/** A clue for "Who is with you?": the relationship, never the name. */
export function whoHint(lang: string, photo: SessionPhoto): string {
  const rel = photo.relation.trim() || '—';
  switch (lang) {
    case 'hi': return `यह आपके ${rel} हैं।`;
    case 'as': return `এওঁ আপোনাৰ ${rel}।`;
    case 'lus': return `Hei hi i ${rel} a ni.`;
    default: return `This is your ${rel}.`;
  }
}

/**
 * The question about the moment in the photo: the newest checked AI question for this photo, else a
 * rule-based one built from the caregiver's words. Null when the photo's topic is not usable.
 */
export function photoQuestionFor(photo: SessionPhoto, bank: PersonalQuestion[], ctx: QuestionContext, patientId: string, now: string): PersonalQuestion | null {
  const ai = bank
    .filter(q => questionUse(q) === 'photo' && q.status === 'approved' && q.language === ctx.language && q.topic.ref === photo.ref)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  if (ai) return ai;
  const topic = ctx.topics.find(t => t.ref === photo.ref);
  return topic ? rulePhotoQuestion({ ...topic, label: photo.name ?? photo.title }, ctx, patientId, now) : null;
}
