import { useEffect, useRef, useState } from 'react';
import { useSneha } from '../context/SnehaContext';
import { questionRepository } from '../data/repo';
import { COGNITIVE_QUESTIONS } from '../data/cognitiveQuestions';
import { DEFAULT_PATIENT_TIME_ZONE, localDayKey } from '../domain/metrics';
import { todayQuestions } from '../services/questionService';
import { toQuestionLanguage } from '../shared/questions/context';
import { PersonalQuestion } from '../shared/questions/types';
import { QUESTIONS_UPDATED } from './useAutoQuestions';

/** A question of the guided conversation's first stage. */
export interface StageQuestion {
  id: string;
  /** 0–2 for the built-in questions cq-1…cq-3, which keep their tailored replies and chips; null for personal ones. */
  builtinIndex: number | null;
  text: string;
  hint: string;
  reply: string;
  chips: string[];
  reason: string;
}

/**
 * Today's conversation questions: the warm built-in opener, then two personal questions
 * (src/services/questionService.ts). Until the stored questions have loaded — and if nothing personal
 * is available — the built-in questions are used. The list is fixed once the conversation moves past
 * the opener, so a late load never changes a question mid-conversation.
 */
export function useTodayQuestions(frozen: boolean): StageQuestion[] {
  const { profile, memoryBank, activityLog, activityLogStatus, todayPlan } = useSneha();
  const lang = profile.primaryLanguage || 'as';
  const honorific = profile.honorific || profile.name;
  const firstFamilyMember = profile.familyMembers?.[0]?.name;

  const builtin = (index: number, reason: string): StageQuestion => {
    const q = COGNITIVE_QUESTIONS[index];
    const pick = (m: Record<string, string>) => m[lang] || m.en || '';
    return {
      id: q.id, builtinIndex: index, reason,
      text: pick(q.questionText(honorific, firstFamilyMember) as Record<string, string>) || pick(q.questionText(profile.name) as Record<string, string>),
      hint: pick(q.hint(honorific, firstFamilyMember) as Record<string, string>), reply: '', chips: []
    };
  };
  const defaults = () => [builtin(0, 'Warm opener.'), builtin(1, 'Built-in question.'), builtin(2, 'Built-in question.')];

  const [questions, setQuestions] = useState<StageQuestion[]>(defaults);
  // New automatic questions arrive in the background; reload them while the patient is still on the opener.
  const [updates, setUpdates] = useState(0);
  useEffect(() => {
    const onUpdate = () => { if (!frozenRef.current) setUpdates(n => n + 1); };
    window.addEventListener(QUESTIONS_UPDATED, onUpdate);
    return () => window.removeEventListener(QUESTIONS_UPDATED, onUpdate);
  }, []);
  const frozenRef = useRef(frozen);
  frozenRef.current = frozen;

  useEffect(() => {
    if (activityLogStatus !== 'ready') return;
    let live = true;
    questionRepository.listQuestions(profile.id).then(bank => {
      if (!live || frozenRef.current) return;
      const timeZone = profile.timeZone ?? DEFAULT_PATIENT_TIME_ZONE;
      const asPersonal = (index: number): PersonalQuestion => ({
        id: COGNITIVE_QUESTIONS[index].id, patient_id: profile.id, source: 'builtin', status: 'approved', language: toQuestionLanguage(lang),
        text: '', hint: '', reply: '', chips: [], topic: { kind: 'memory', ref: `builtin:${COGNITIVE_QUESTIONS[index].id}` }, gentle: true,
        model_id: null, prompt_version: null, created_at: '', reviewed_by: null, reviewed_at: null, notes: []
      });
      const now = new Date().toISOString();
      const { chosen } = todayQuestions({
        profile, memoryBank, log: activityLog, timeZone, today: localDayKey(now, timeZone), now,
        easierDay: todayPlan?.context.state === 'some_effect' || todayPlan?.context.state === 'strong_effect',
        bank, builtins: [asPersonal(1), asPersonal(2)]
      });
      setQuestions([
        builtin(0, 'Warm opener.'),
        ...chosen.map(({ question: q, reason }) => {
          const index = COGNITIVE_QUESTIONS.findIndex(c => c.id === q.id);
          return q.source === 'builtin' && index >= 0
            ? builtin(index, reason)
            : { id: q.id, builtinIndex: null, text: q.text, hint: q.hint, reply: q.reply, chips: q.chips, reason };
        })
      ]);
    }).catch(() => undefined); // the built-in questions stay
    return () => { live = false; };
    // Computed once per patient and language when the records are ready
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activityLogStatus, profile.id, lang, updates]);

  return questions;
}
