/**
 * DEVELOPMENT FIXTURE — synthetic people and events only.
 * Builds a Day 0 → Day 1 → Day 2 journey by driving the real ActivitySessionRecorder with a
 * fake clock, so every record is produced exactly as the app would produce it. No metric is
 * written directly: analytics must compute everything from these raw records.
 */
import { ActivityAttempt, ActivityLog, ActivitySession } from '../domain/activityLog';
import { ActivitySessionRecorder } from '../domain/sessionRecorder';
import { createMemory, MemoryRecord } from '../domain/memoryBank';
import { PatientProfile } from '../types/sneha';

export const JOURNEY_PATIENT_ID = 'fixture-patient-001';

export function buildSyntheticJourney() {
  let clock = Date.parse('2026-10-19T04:30:00.000Z');
  let ids = 0;
  const sessions = new Map<string, ActivitySession>();
  const attempts: ActivityAttempt[] = [];
  const recorder = (type: ActivitySession['activity_type']) => new ActivitySessionRecorder(type, {
    patientId: () => JOURNEY_PATIENT_ID,
    language: () => 'as',
    now: () => clock,
    newId: () => `fx-${++ids}`,
    saveSession: s => { sessions.set(s.id, s); },
    saveAttempt: a => { attempts.push(a); }
  });
  const wait = (ms: number) => { clock += ms; };
  const at = (iso: string) => { clock = Date.parse(iso); };

  // ── Day 0: caregiver onboarding (no activity yet) ──
  const profile: PatientProfile = {
    id: JOURNEY_PATIENT_ID, name: 'Synthetic Fixture Patient', honorific: 'Koka', age: 76, gender: '',
    primaryLanguage: 'as', hometown: '', pastProfession: '', interests: [], favoriteMusic: [], favoriteFood: [],
    favoriteFestivals: [], nostalgicMemories: [],
    familyMembers: [{ id: 'fx-fam-1', name: 'Synthetic Daughter', relation: 'Daughter', photoUrl: '', photoMediaId: 'fx-media-1' }],
    routine: [
      { id: 'r1', time: '07:00 AM', activity: 'Tea', category: 'tea', contextualPrompt: '' },
      { id: 'r2', time: '08:00 AM', activity: 'Walk', category: 'walk', contextualPrompt: '' },
      { id: 'r3', time: '01:00 PM', activity: 'Lunch', category: 'meal', contextualPrompt: '' },
      { id: 'r4', time: '09:00 PM', activity: 'Sleep', category: 'sleep', contextualPrompt: '' }
    ],
    fontSizePreference: 'large', highContrastMode: false, voiceSpeed: 0.95, timeZone: 'Asia/Kolkata'
  };
  const memories: MemoryRecord[] = [
    createMemory({ type: 'place', title: 'Synthetic tea garden', language: 'as' },
      { id: 'fx-mem-1', patientId: JOURNEY_PATIENT_ID, actor: 'Synthetic caregiver', now: new Date(clock).toISOString() })
  ];

  // ── Day 1 ──
  at('2026-10-20T04:30:00.000Z');
  const c1 = recorder('conversation');
  c1.present('chat-0', 'cq-1', 1, 'v1'); wait(4000); c1.respond('unscorable', { inputMode: 'voice', asrConfidence: 0.9 });
  c1.present('chat-1', 'cq-2', 1, 'v1'); wait(3000); c1.respond('recognition_failed', { inputMode: 'voice', asrConfidence: 0.3 });
  wait(3000); c1.respond('unscorable', { inputMode: 'voice', asrConfidence: 0.8 });
  c1.present('chat-2', 'cq-3', 1, 'v1'); wait(5000); c1.respond('unscorable', { inputMode: 'tap' });
  c1.present('image', 'img-tea-cup', 1, 'v1'); wait(6000); c1.respond('unscorable', { inputMode: 'voice', asrConfidence: 0.85 });
  c1.present('story', 'story-ne-bihu#0', 1, 'v1'); wait(7000); c1.answer(true);
  c1.complete();

  wait(60_000);
  const o1 = recorder('object_recognition');
  o1.present('0:cup', 'obj-ne-tea-cup', 2, 'v1'); wait(5000); o1.answer(false); o1.hint(); wait(3000); o1.answer(true);
  o1.present('1:umbrella', 'obj-ne-umbrella', 2, 'v1'); wait(2500); o1.answer(true);
  o1.present('2:comb', 'obj-ne-comb', 2, 'v1'); wait(2000); o1.skip();
  o1.complete();

  // ── Day 2 ──
  at('2026-10-21T03:30:00.000Z');
  const p2 = recorder('photo_recall');
  p2.present('round-1', 'fx-fam-1', 1, 'patient-media'); p2.markCaregiverAssisted(); wait(9000); p2.answer(true);
  p2.complete();

  at('2026-10-21T03:40:00.000Z');
  const r2 = recorder('routine_recall');
  r2.present('0', 'r2', 1, 'patient-routine'); wait(3000); r2.answer(true);
  r2.present('1', 'r3', 1, 'patient-routine'); wait(4000); r2.answer(true);
  r2.complete();

  at('2026-10-21T03:50:00.000Z');
  const s2 = recorder('story_recall');
  s2.present('story-ne-bihu:0', 'story-ne-bihu#0', 2, 'v1'); wait(5000);
  s2.dispose(); // left the activity without answering

  const log: ActivityLog = { sessions: [...sessions.values()], attempts };
  return { profile, memories, log };
}
