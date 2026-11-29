import React, { useCallback, useEffect, useState } from 'react';
import { MessageCircleQuestion, RefreshCw, Sparkles } from 'lucide-react';
import { useSneha } from '../../context/SnehaContext';
import { questionRepository } from '../../data/repo';
import { AiQuestionConsent, AutoQuestionState } from '../../data/repo/questionRepository';
import { DEFAULT_PATIENT_TIME_ZONE } from '../../domain/metrics';
import { useTodayQuestions } from '../../hooks/useTodayQuestions';
import { runAutoQuestions, QUESTIONS_UPDATED } from '../../hooks/useAutoQuestions';
import { useOnline } from '../../hooks/useOnline';
import { isCloudConfigured } from '../../services/cloud/supabaseClient';
import { AUTO_REASON_TEXT } from '../../services/autoQuestions';
import { giveConsent, QuestionError, questionContextFor, reviewQuestion, withdrawConsent } from '../../services/questionService';
import { ruleQuestions } from '../../shared/questions/rules';
import { AI_QUESTION_CONSENT_V3, PersonalQuestion, questionUse } from '../../shared/questions/types';
import { AI_VOICE_CONSENT_V1 } from '../../shared/voice/turn';

const TOPIC_TEXT: Record<string, string> = {
  family: 'Family', place: 'Place', festival: 'Festival', food: 'Food', music: 'Music', hobby: 'Interest', memory: 'Memory', routine: 'Routine', work: 'Work',
  object: 'Everyday object', story: 'Story'
};

/**
 * Personal conversation and picture questions: today's choice, and the automatic Gemini questions
 * (made from what the caregiver entered and what the patient found hard, asked without approval after
 * review, as Gemini writes them). The caregiver sees every automatic question and can stop any of them.
 */
export const QuestionBankPanel: React.FC = () => {
  const { profile, caregiverProfile, memoryBank, activityLog, todayPlan } = useSneha();
  const reviewer = caregiverProfile.id || 'local-caregiver';
  const today = useTodayQuestions(false);
  const online = useOnline();
  const [bank, setBank] = useState<PersonalQuestion[]>([]);
  const [consent, setConsent] = useState<AiQuestionConsent | null>(null);
  const [voiceConsent, setVoiceConsent] = useState<AiQuestionConsent | null>(null);
  const [auto, setAuto] = useState<AutoQuestionState | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const easierDay = todayPlan?.context.state === 'some_effect' || todayPlan?.context.state === 'strong_effect';

  const reload = useCallback(async () => {
    const [qs, c, vc, a] = await Promise.all([
      questionRepository.listQuestions(profile.id), questionRepository.getConsent(profile.id),
      questionRepository.getVoiceConsent(profile.id), questionRepository.getAutoState(profile.id)
    ]);
    setBank(qs.sort((x, y) => y.created_at.localeCompare(x.created_at)));
    setConsent(c);
    setVoiceConsent(vc);
    setAuto(a);
  }, [profile.id]);
  useEffect(() => { reload().catch(() => setMessage('Questions could not be loaded from this device.')); }, [reload]);
  useEffect(() => {
    const onUpdate = () => { reload().catch(() => undefined); };
    window.addEventListener(QUESTIONS_UPDATED, onUpdate);
    return () => window.removeEventListener(QUESTIONS_UPDATED, onUpdate);
  }, [reload]);

  const ctx = questionContextFor({
    profile, memoryBank, log: activityLog, timeZone: profile.timeZone ?? DEFAULT_PATIENT_TIME_ZONE, bank, easierDay
  });
  const ruleCount = ruleQuestions(ctx, profile.id, '').length;
  const noteFor = (ref: string) => ctx.practiceNotes?.find(n => n.ref === ref)?.note;
  const labelFor = (ref: string) => ctx.topics.find(t => t.ref === ref)?.label ?? ref;

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setMessage(null);
    try { await work(); } catch (e) {
      setMessage(e instanceof QuestionError || e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      await reload();
      setBusy(false);
    }
  };

  const makeNow = () => run(async () => {
    const res = await runAutoQuestions({ profile, memoryBank, log: activityLog, easierDay, force: true });
    setMessage(res.ran
      ? `${res.accepted} new question${res.accepted === 1 ? '' : 's'} ready and used in today's questions${res.dropped ? `; ${res.dropped} left out (not about anything you entered, or incomplete)` : ''}.`
      : res.message ?? AUTO_REASON_TEXT[res.reason]);
  });

  const automatic = bank.filter(q => q.source === 'ai' && (q.status === 'approved' || q.status === 'suggested'));
  const stopped = bank.filter(q => q.source === 'ai' && (q.status === 'retired' || q.status === 'rejected')).length;
  const needsNewConsent = consent !== null && consent.statement_version !== 'v3';
  const button = 'px-3 py-1.5 rounded-lg text-xs font-bold border';

  return (
    <div className="bg-white/95 backdrop-blur-2xl border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-xl space-y-4" data-testid="question-bank">
      <div className="flex items-center gap-2 border-b border-slate-100 pb-3 text-slate-900">
        <MessageCircleQuestion className="w-5 h-5 text-indigo-600" />
        <h2 className="text-base sm:text-lg font-black tracking-tight">Personal conversation and picture questions</h2>
      </div>

      <div className="text-xs space-y-1.5" data-testid="today-questions">
        <p className="font-bold text-slate-800">Today's questions</p>
        <ol className="list-decimal list-inside space-y-1 text-slate-700">
          {today.map(q => <li key={q.id}>{q.text} <span className="text-slate-500">({q.reason})</span></li>)}
        </ol>
        <p className="text-slate-500">
          Questions come from what you entered (family, places, interests, routine, memories and photo descriptions)
          {' '}({ruleCount} built on this device) and from Gemini ({automatic.length} ready). Something the patient found hard in any
          activity comes up again in the next session as a relaxed chat; questions never test memory.
        </p>
        {ctx.practiceRefs.length > 0 && (
          <details data-testid="practice-topics">
            <summary className="cursor-pointer text-slate-700 font-bold">Being practised ({ctx.practiceRefs.length})</summary>
            <ul className="mt-1 list-disc list-inside text-slate-600">
              {ctx.practiceRefs.map(ref => <li key={ref}>{labelFor(ref)} — {noteFor(ref)}</li>)}
            </ul>
          </details>
        )}
      </div>

      <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2" data-testid="auto-questions">
        <p className="font-bold text-slate-800 flex items-center gap-1.5"><Sparkles className="w-4 h-4 text-amber-600" /> Questions made by Google Gemini</p>
        {consent && !needsNewConsent ? (
          <p className="text-slate-600">
            On since {new Date(consent.at).toLocaleDateString('en-IN')}: new questions are made automatically and asked as Gemini writes them.{' '}
            <button type="button" className="underline font-bold" disabled={busy} onClick={() => run(() => withdrawConsent(questionRepository, profile.id))}>Turn off (withdraw consent)</button>
          </p>
        ) : (
          <div className="space-y-2">
            {needsNewConsent && <p className="font-bold text-amber-800">Gemini questions are now asked automatically and as Gemini writes them, without wording checks. Please read and agree to the updated consent.</p>}
            <p className="text-slate-700">{AI_QUESTION_CONSENT_V3}</p>
            <button type="button" disabled={busy} onClick={() => run(() => giveConsent(questionRepository, profile.id, reviewer, new Date().toISOString()))}
              className={`${button} bg-white border-slate-300 text-slate-800`} data-testid="question-consent-agree">I agree</button>
          </div>
        )}
        {auto?.lastRun && (
          <p className="text-slate-600" data-testid="auto-last-run">
            Last made {new Date(auto.lastRun.at).toLocaleString('en-IN')}: {auto.lastRun.error
              ? `not possible (${auto.lastRun.error})`
              : `${auto.lastRun.accepted} new, ${auto.lastRun.dropped} left out (not about anything you entered, or incomplete)`}.
          </p>
        )}
        <button type="button" disabled={busy || !consent || needsNewConsent || !online} onClick={makeNow}
          className="px-4 py-2 rounded-xl bg-[var(--primary-color)] text-white font-extrabold disabled:opacity-40 inline-flex items-center gap-1.5">
          <RefreshCw className="w-3.5 h-3.5" /> {busy ? 'Working…' : 'Make new questions now'}
        </button>
        {!online && <p className="text-amber-800 font-bold">Offline: new Gemini questions are made when back online. Today's questions still work.</p>}
        {!isCloudConfigured && <p className="text-slate-500">Needs the SNEHA cloud account (Caregiver Account) and an internet connection.</p>}
        {message && <p className="font-bold text-slate-800" role="status">{message}</p>}
      </div>

      <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2" data-testid="voice-consent">
        <p className="font-bold text-slate-800">Voice conversation with Gemini</p>
        <p className="text-slate-600">
          SNEHA speaks the questions in a natural voice (including Assamese and Mizo), listens to the answer, and replies
          personally with up to two gentle follow-ups. Every reply is checked before it is spoken. Without this, SNEHA uses
          the device's voice and fixed replies.
        </p>
        {voiceConsent ? (
          <p className="text-slate-600">
            Consent given on {new Date(voiceConsent.at).toLocaleDateString('en-IN')}.{' '}
            <button type="button" className="underline font-bold" disabled={busy}
              onClick={() => run(() => questionRepository.setVoiceConsent(null, profile.id))}>Withdraw consent</button>
          </p>
        ) : (
          <div className="space-y-2">
            <p className="text-slate-700">{AI_VOICE_CONSENT_V1}</p>
            <button type="button" disabled={busy}
              onClick={() => run(() => questionRepository.setVoiceConsent({ patient_id: profile.id, statement_version: 'v1', given_by: reviewer, at: new Date().toISOString() }, profile.id))}
              className={`${button} bg-white border-slate-300 text-slate-800`}>I agree</button>
          </div>
        )}
        <p className="text-slate-500">Needs the SNEHA cloud account and the internet. A free Gemini key allows very few voice clips a day; enable billing for daily use.</p>
      </div>

      {automatic.length > 0 && (
        <details className="text-xs" data-testid="automatic-questions">
          <summary className="cursor-pointer font-bold text-slate-800">Asked automatically ({automatic.length}){stopped ? ` · ${stopped} stopped` : ''}</summary>
          <ul className="mt-2 space-y-1">
            {automatic.map(q => (
              <li key={q.id} className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl border border-slate-200">
                <span>
                  <span className="text-[10px] font-bold uppercase text-slate-500 mr-1">
                    {questionUse(q) === 'photo' ? 'Picture' : 'Chat'} · {TOPIC_TEXT[q.topic.kind] ?? q.topic.kind}{noteFor(q.topic.ref) ? ' · practising' : ''}
                  </span>
                  {q.text}
                </span>
                <button type="button" disabled={busy} className={`${button} bg-white border-slate-300`}
                  onClick={() => run(() => reviewQuestion(questionRepository, q, 'retired', reviewer, new Date().toISOString()))}>Stop using</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
};
