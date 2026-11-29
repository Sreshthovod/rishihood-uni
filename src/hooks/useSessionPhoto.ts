import { useCallback, useEffect, useState } from 'react';
import { useSneha } from '../context/SnehaContext';
import { questionRepository } from '../data/repo';
import { buildItemHistory } from '../domain/itemHistory';
import { DEFAULT_PATIENT_TIME_ZONE, localDayKey } from '../domain/metrics';
import { questionContextFor } from '../services/questionService';
import {
  needsWhoStep, orderSessionPhotos, photoQuestionFor, rightToday, SessionPhoto, sessionPhotoPool, whoChoices, whoHint, whoQuestion
} from '../services/sessionPhotos';
import { PersonalQuestion } from '../shared/questions/types';

export interface SessionPicture {
  photo: SessionPhoto;
  /** The question about the moment in the photo (Gemini, or rule-based from the caregiver's words). */
  question: PersonalQuestion;
  /** Asked first, only for a person the patient got wrong or needed a clue for before. */
  who: { ask: string; hint: string; choices: string[] } | null;
}

/**
 * The session's picture (services/sessionPhotos.ts): today's order of the caregiver's photos, with
 * the photo the patient is practising first. Fixed once loaded; "another picture" moves to the next.
 * Null when there are no usable photos (the built-in pictures are shown instead).
 */
export function useSessionPhoto(): { picture: SessionPicture | null; count: number; next: () => void } {
  const { profile, memoryBank, activityLog, activityLogStatus, todayPlan, activityDifficulty } = useSneha();
  const lang = profile.primaryLanguage || 'as';
  const honorific = profile.honorific || profile.name;
  const [pictures, setPictures] = useState<SessionPicture[]>([]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (activityLogStatus !== 'ready') return;
    let live = true;
    questionRepository.listQuestions(profile.id).catch(() => [] as PersonalQuestion[]).then(bank => {
      if (!live) return;
      const timeZone = profile.timeZone ?? DEFAULT_PATIENT_TIME_ZONE;
      const now = new Date().toISOString();
      const easierDay = todayPlan?.context.state === 'some_effect' || todayPlan?.context.state === 'strong_effect';
      const ctx = questionContextFor({ profile, memoryBank, log: activityLog, timeZone, bank, easierDay });
      const history = buildItemHistory(activityLog, { patientId: profile.id, timeZone, activityType: 'photo_recall' });
      const pool = sessionPhotoPool(profile, memoryBank, new Set(ctx.topics.map(t => t.ref)));
      const level = activityDifficulty.photo_recall || 1;
      const today = localDayKey(now, timeZone);
      const known = rightToday(activityLog, profile.id, timeZone, today);
      const list = orderSessionPhotos(pool, history, today, easierDay).flatMap(photo => {
        const question = photoQuestionFor(photo, bank, ctx, profile.id, now);
        if (!question) return [];
        const who = needsWhoStep(photo, pool, history, { easier: easierDay, rightToday: known })
          ? { ask: whoQuestion(lang, honorific), hint: whoHint(lang, photo), choices: whoChoices(photo, pool, level) }
          : null;
        return [{ photo, question, who }];
      });
      setPictures(list);
      setIndex(0);
    });
    return () => { live = false; };
    // Chosen once per patient and language when the records are ready, like today's questions
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activityLogStatus, profile.id, lang]);

  const next = useCallback(() => setIndex(i => (pictures.length ? (i + 1) % pictures.length : 0)), [pictures.length]);
  return { picture: pictures[index] ?? null, count: pictures.length, next };
}
