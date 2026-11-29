import { useEffect, useRef } from 'react';
import { useSneha } from '../context/SnehaContext';
import { questionRepository } from '../data/repo';
import { ActivityLog } from '../domain/activityLog';
import { MemoryRecord } from '../domain/memoryBank';
import { DEFAULT_PATIENT_TIME_ZONE, localDayKey } from '../domain/metrics';
import { AutoResult, ensureFreshQuestions } from '../services/autoQuestions';
import { getCloudApi, isCloudConfigured } from '../services/cloud/supabaseClient';
import { questionContextFor } from '../services/questionService';
import { PatientProfile } from '../types/sneha';
import { newId } from '../utils/id';

/** Fired on window when new automatic questions were saved; today's questions reload (if still on the opener). */
export const QUESTIONS_UPDATED = 'sneha:questions-updated';

/** One background run for the patient (also used by the caregiver panel's "Make new questions now"). */
export async function runAutoQuestions(input: { profile: PatientProfile; memoryBank: MemoryRecord[]; log: ActivityLog; easierDay: boolean; force?: boolean }): Promise<AutoResult> {
  const { profile, memoryBank, log, easierDay } = input;
  const timeZone = profile.timeZone ?? DEFAULT_PATIENT_TIME_ZONE;
  const bank = await questionRepository.listQuestions(profile.id);
  const ctx = questionContextFor({ profile, memoryBank, log, timeZone, bank, easierDay });
  const api = isCloudConfigured ? await getCloudApi().catch(() => null) : null;
  const result = await ensureFreshQuestions({
    repo: questionRepository, newId, now: () => new Date().toISOString(),
    online: () => typeof navigator === 'undefined' || navigator.onLine !== false,
    generate: api ? (context, count, version) => api.generateQuestions(context, count, version) : null
  }, {
    patientId: profile.id, ctx, today: localDayKey(new Date().toISOString(), timeZone), force: input.force,
    askedIds: new Set(log.attempts.filter(a => a.patient_id === profile.id && a.content_id).map(a => a.content_id!))
  });
  if (result.ran && result.accepted > 0 && typeof window !== 'undefined') window.dispatchEvent(new Event(QUESTIONS_UPDATED));
  return result;
}

/**
 * Keeps the next session's questions fresh in the background: when the app opens, when the patient
 * view opens, and after each finished activity session (a new mistake to practise), plus when the
 * caregiver's entries change. ensureFreshQuestions decides whether anything needs asking.
 */
export function useAutoQuestions(): void {
  const { profile, memoryBank, activityLog, activityLogStatus, todayPlan, activeRole } = useSneha();
  const latest = useRef({ profile, memoryBank, activityLog, todayPlan });
  latest.current = { profile, memoryBank, activityLog, todayPlan };

  const endedSessions = activityLog.sessions.filter(s => s.patient_id === profile.id && s.end_reason !== null).length;
  const easierDay = todayPlan?.context.state === 'some_effect' || todayPlan?.context.state === 'strong_effect';
  const entriesKey = `${profile.primaryLanguage}|${profile.familyMembers?.length ?? 0}|${memoryBank.length}|${profile.routine?.length ?? 0}`;

  useEffect(() => {
    if (activityLogStatus !== 'ready' || !profile.id) return;
    const t = setTimeout(() => {
      const { profile: p, memoryBank: m, activityLog: log } = latest.current;
      runAutoQuestions({ profile: p, memoryBank: m, log, easierDay }).catch(() => undefined);
    }, 1500);
    return () => clearTimeout(t);
  }, [activityLogStatus, profile.id, endedSessions, entriesKey, easierDay, activeRole]);
}
