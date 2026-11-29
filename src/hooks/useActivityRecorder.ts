import { useEffect, useRef } from 'react';
import { useSneha } from '../context/SnehaContext';
import { ActivitySessionRecorder, findResumableSession } from '../domain/sessionRecorder';
import { RecordedActivityType } from '../domain/activityLog';
import { ACTIVITY_LIBRARY } from '../domain/activityLibrary';
import { newId } from '../utils/id';

/**
 * One recorder per mounted activity. Records every answer to the activity log, continues a
 * recent open session after a reload, and ends the session as abandoned if the activity is
 * left before completion.
 */
export function useActivityRecorder(activityType: RecordedActivityType): ActivitySessionRecorder {
  const { profile, activityLog, saveActivitySession, saveActivityAttempt } = useSneha();

  // Latest values for the recorder's callbacks (they outlive individual renders)
  const latest = useRef({ profile, activityLog, saveActivitySession, saveActivityAttempt });
  latest.current = { profile, activityLog, saveActivitySession, saveActivityAttempt };

  const recorder = useRef<ActivitySessionRecorder | null>(null);
  if (!recorder.current) {
    recorder.current = new ActivitySessionRecorder(activityType, {
      patientId: () => latest.current.profile.id,
      language: () => latest.current.profile.primaryLanguage,
      now: () => Date.now(),
      newId,
      saveSession: s => latest.current.saveActivitySession(s),
      saveAttempt: a => latest.current.saveActivityAttempt(a),
      activityVersion: ACTIVITY_LIBRARY[activityType].version,
      isOffline: () => typeof navigator !== 'undefined' && navigator.onLine === false,
      resume: () => findResumableSession(latest.current.activityLog, latest.current.profile.id, activityType, Date.now())
    });
  }

  useEffect(() => () => recorder.current?.dispose(), []);

  return recorder.current;
}
