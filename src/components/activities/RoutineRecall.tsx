import { usePersonalisedOrder } from '../../hooks/usePersonalisedOrder';
import React, { useState, useEffect, useRef } from 'react';
import { useSneha } from '../../context/SnehaContext';
import { useActivityRecorder } from '../../hooks/useActivityRecorder';
import { ActivityControls } from './ActivityControls';
import { ACTIVITY_LIBRARY } from '../../domain/activityLibrary';
import { voiceService } from '../../services/voiceService';
import { voiceCommandService } from '../../services/voiceCommandService';
import { engagementCollector } from '../../services/activityEngine/EngagementCollector';
import { getActivityTranslations } from '../../data/activityTranslations';
import { 
  Clock, 
  CheckCircle2, 
  Award, 
  RotateCcw, 
  ArrowRight,
  Sparkles,
  HelpCircle,
  Volume2
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface RoutineRecallProps {
  onFinish: () => void;
}

export const RoutineRecall: React.FC<RoutineRecallProps> = ({ onFinish }) => {
  const { profile, recordActivityMetric, activityDifficulty, demoDay, recordActivityResult } = useSneha();

  // Use stored routine items from patient's profile
  const routineList = profile.routine && profile.routine.length >= 2
    ? profile.routine
    : [
        { id: 'r-1', time: '07:00 AM', activity: 'Morning warm ginger chai and garden look', category: 'tea' as const, contextualPrompt: '' },
        { id: 'r-2', time: '08:00 AM', activity: 'Light morning walk with neighbor', category: 'walk' as const, contextualPrompt: '' },
        { id: 'r-3', time: '01:00 PM', activity: 'Comforting warm lunch with dal and rice', category: 'meal' as const, contextualPrompt: '' },
        { id: 'r-4', time: '04:30 PM', activity: 'Afternoon rest and evening tea', category: 'rest' as const, contextualPrompt: '' }
      ];

  const currentDiff = activityDifficulty.routine_recall || 1;
  const recorder = useActivityRecorder('routine_recall');
  const [stepIndex, setStepIndex] = useState(0);
  const [phase, setPhase] = useState<'recall' | 'completed'>('recall');
  const [options, setOptions] = useState<string[]>([]);
  const [attempts, setAttempts] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);

  const startTimeRef = useRef<number>(Date.now());
  // Each question asks for the step after one routine step; the answer step identifies it.
  // Questions are asked in today's personalised order (domain/itemHistory.ts): steps that needed
  // help come first, then the rest.
  const answerIds = routineList.slice(1).map(r => r.id);
  const { items: order } = usePersonalisedOrder('routine_recall', answerIds, answerIds.length);
  const questionSteps = order.map(o => routineList.findIndex(r => r.id === o.id) - 1).filter(i => i >= 0);
  const step = questionSteps[stepIndex] ?? stepIndex;
  const currentItem = routineList[step];
  const nextItem = routineList[(step + 1) % routineList.length];
  const clueReady = order[stepIndex]?.suggestHint ?? false;

  // Prepare sequence question: "What do you usually do after X?" or "What comes next?"
  useEffect(() => {
    if (!currentItem || !nextItem) return;

    startTimeRef.current = Date.now();
    recorder.present(`${stepIndex}`, nextItem.id, currentDiff, ACTIVITY_LIBRARY.routine_recall.contentVersion);
    setAttempts(0);
    setHintsUsed(0);
    setShowHint(false);
    setFeedback(null);

    const correctAnswer = nextItem.activity;
    const otherActivities = routineList
      .filter(r => r.id !== nextItem.id && r.id !== currentItem.id)
      .map(r => r.activity);
    const distractorPool = [
      'Evening family music & relaxation',
      'Gentle reading in the armchair',
      'Watering the green Tulsi balcony plant'
    ];
    const candidateDistractors = Array.from(new Set([...otherActivities, ...distractorPool])).slice(0, currentDiff === 1 ? 1 : 2);
    const generated = [correctAnswer, ...candidateDistractors].sort(() => 0.5 - Math.random());
    setOptions(generated);

    const loc = getActivityTranslations(profile.primaryLanguage);
    const questionSpoken = loc.routineRecall.questionSpoken(currentItem.activity, generated[0] || '', generated[1] || '');

    const voiceHandlers = generated.map((opt, i) => ({
      label: opt,
      badgeIndex: i + 1,
      keywords: [opt, opt.toLowerCase(), `option ${i + 1}`, `number ${i + 1}`, 'pehla', 'dusra', '১', '২'],
      action: () => handleSelectOption(opt, correctAnswer, 'voice')
    }));

    voiceCommandService.registerScreenOptions(voiceHandlers, questionSpoken);

    const timer = setTimeout(() => {
      voiceService.speak(questionSpoken, profile.primaryLanguage, profile.voiceSpeed);
    }, 450);

    return () => {
      clearTimeout(timer);
      voiceCommandService.clearScreenOptions();
    };
  }, [stepIndex, currentDiff, profile.primaryLanguage]);

  const handleNeedHint = () => {
    if (!nextItem) return;
    recorder.hint();
    setHintsUsed(prev => prev + 1);
    setShowHint(true);
    const loc = getActivityTranslations(profile.primaryLanguage);
    const clue = loc.routineRecall.clueSpoken(nextItem.time, nextItem.activity);
    voiceService.speak(clue, profile.primaryLanguage, profile.voiceSpeed);
  };

  const handleSelectOption = (selected: string, targetAnswer = nextItem.activity, inputMode: 'tap' | 'voice' = 'tap') => {
    if (feedback === 'correct') return;
    recorder.answer(selected === targetAnswer, inputMode);

    const elapsed = Date.now() - startTimeRef.current;
    const newAttempts = attempts + 1;
    setAttempts(newAttempts);

    if (selected === targetAnswer) {
      setFeedback('correct');
      confetti({ particleCount: 35, spread: 55, origin: { y: 0.7 } });

      const loc = getActivityTranslations(profile.primaryLanguage);
      const praise = loc.routineRecall.praiseSpoken(nextItem.time, nextItem.activity);
      voiceService.speak(praise, profile.primaryLanguage, profile.voiceSpeed);

      // Record structured result
      const signal = engagementCollector.calculateEngagementSignal(true, elapsed, newAttempts, hintsUsed);
      engagementCollector.recordResult({
        patient_id: profile.id,
        activity_id: `routine-${currentItem.id}`,
        activity_type: 'routine_recall',
        context_used: `Daily habit sequence: ${currentItem.time} -> ${nextItem.time}`,
        difficulty: currentDiff,
        question_number: stepIndex + 1,
        response: selected,
        correct: true,
        response_time: elapsed,
        attempts: newAttempts,
        hints_used: hintsUsed,
        completion: 'completed',
        engagement_signal: signal,
        timestamp: new Date().toISOString()
      });

      // Record to workflowService for multi-day reporting
      recordActivityResult({
        patient_id: profile.id,
        session_id: `day-${demoDay}-session`,
        activity_id: `routine-${currentItem.id}`,
        activity_type: 'routine_recall',
        content_ids: [currentItem.id],
        difficulty: currentDiff,
        accuracy: newAttempts === 1 ? 100 : 70,
        response_time: elapsed,
        attempts: newAttempts,
        hints_used: hintsUsed,
        completion: 'completed',
        engagement_signal: signal,
        timestamp: new Date().toISOString()
      });

      // Record metric
      recordActivityMetric({
        activityType: 'routine_recall',
        activityTitle: `Routine Recall: ${currentItem.time} habit`,
        difficultyLevel: currentDiff,
        accuracy: newAttempts === 1 ? 100 : 70,
        completionStatus: 'completed',
        responseTimeMs: elapsed,
        attemptsCount: newAttempts,
        hesitationCount: hintsUsed,
        engagementScore: 92,
        domain: 'temporal_orientation',
        notes: `Recalled habitual next step after ${currentItem.time}.`
      });

      setTimeout(() => {
        if (stepIndex + 1 < routineList.length - 1) {
          setStepIndex(prev => prev + 1);
        } else {
          recorder.complete();
          setPhase('completed');
        }
      }, 2300);
    } else {
      setFeedback('wrong');
      const loc = getActivityTranslations(profile.primaryLanguage);
      voiceService.speak(
        loc.routineRecall.tryAgainSpoken,
        profile.primaryLanguage,
        profile.voiceSpeed
      );
    }
  };

  const handleSkip = () => {
    recorder.skip();
    if (stepIndex + 1 < routineList.length - 1) {
      setStepIndex(prev => prev + 1);
    } else {
      recorder.complete();
      setPhase('completed');
    }
  };

  const handleRepeatQuestion = () => {
    if (!currentItem || options.length === 0) return;
    const loc = getActivityTranslations(profile.primaryLanguage);
    const spoken = loc.routineRecall.questionSpoken(currentItem.activity, options[0] || '', options[1] || '');
    voiceService.speak(spoken, profile.primaryLanguage, profile.voiceSpeed);
  };

  if (phase === 'completed') {
    return (
      <div className="max-w-xl mx-auto p-8 rounded-3xl bg-white/95 backdrop-blur-xl border-3 border-emerald-400 shadow-2xl text-center space-y-6 animate-in zoom-in-95">
        <div className="w-20 h-20 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-lg">
          <Award className="w-10 h-10" />
        </div>
        <h2 className="text-3xl font-black text-slate-900">
          Wonderful Routine Recall!
        </h2>
        <p className="text-base sm:text-lg text-slate-600 font-medium">
          You remembered the gentle rhythms of your daily life so well. A peaceful day brings peace of mind.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
          <button
            onClick={() => { setStepIndex(0); setPhase('recall'); }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-base shadow-md transition active:scale-95"
          >
            <RotateCcw className="w-5 h-5" />
            <span>Try Again</span>
          </button>
          <button
            onClick={onFinish}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-900 text-white font-extrabold text-base shadow-md transition active:scale-95"
          >
            <span>Today's Activities</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-6 sm:p-8 rounded-3xl bg-white/95 backdrop-blur-xl border-3 border-amber-400 shadow-2xl space-y-6">
      {/* Friendly Routine Header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-black">
            <Clock className="w-5 h-5" />
          </span>
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-200">
              Daily Rhythm &amp; Memory Practice
            </span>
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
              What Comes Next in Your Day?
            </h3>
          </div>
        </div>

        <button
          onClick={handleRepeatQuestion}
          className="p-2.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition"
          title="Repeat Question"
        >
          <Volume2 className="w-6 h-6" />
        </button>
      </div>

      {/* Routine Step Card */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-200 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">
            Step {stepIndex + 1}: {currentItem.time}
          </span>
          <span className="text-xs font-extrabold px-3 py-1 bg-amber-200 text-amber-950 rounded-full">
            Completed First
          </span>
        </div>
        <p className="text-xl sm:text-2xl font-black text-slate-900 leading-snug">
          "{currentItem.activity}"
        </p>
      </div>

      {/* Question Prompt */}
      <div className="text-center py-2">
        <p className="text-lg sm:text-xl font-extrabold text-slate-800">
          What do you usually do after this?
        </p>
      </div>

      {/* Feedback Banner */}
      {feedback === 'correct' && (
        <div className="p-4 rounded-2xl bg-emerald-100 border-2 border-emerald-400 text-emerald-950 font-black text-lg flex items-center justify-center gap-2">
          <CheckCircle2 className="w-6 h-6 text-emerald-600" />
          <span>Very Good! That is exactly what comes next!</span>
        </div>
      )}

      {feedback === 'wrong' && (
        <div className="p-3.5 rounded-2xl bg-amber-100 border-2 border-amber-300 text-amber-950 font-bold text-sm flex items-center justify-center gap-2">
          <span>That's okay, let's try once more!</span>
        </div>
      )}

      {showHint && (
        <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 text-sm font-semibold">
          💡 <strong>Gentle Clue:</strong> Think about your peaceful routine around {nextItem.time}.
        </div>
      )}

      {/* Large Fallback Buttons */}
      <div className="grid grid-cols-1 gap-3.5 pt-1">
        {options.map((opt, idx) => {
          const badgeIndex = idx + 1;
          return (
            <button
              key={idx}
              disabled={feedback === 'correct'}
              onClick={() => handleSelectOption(opt)}
              className="w-full min-h-[64px] p-4 sm:p-5 rounded-3xl bg-white hover:bg-amber-50 active:bg-amber-100 border-3 border-slate-200 hover:border-amber-500 text-slate-900 font-black text-lg sm:text-xl flex items-center justify-start gap-4 shadow-xs transition active:scale-95 text-left cursor-pointer"
            >
              <span className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center text-lg font-black border border-amber-300 flex-shrink-0">
                {badgeIndex}
              </span>
              <span className="flex-1 leading-tight">{opt}</span>
            </button>
          );
        })}
      </div>

      {!showHint && (
        <div className="pt-2 text-center">
          <button
            onClick={handleNeedHint}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 transition ${clueReady ? 'ring-2 ring-amber-400' : ''}`}
          >
            <HelpCircle className="w-4 h-4" />
            <span>{clueReady ? 'A clue is ready if you would like it' : 'Need a gentle clue?'}</span>
          </button>
        </div>
      )}

      {feedback !== 'correct' && <ActivityControls key={stepIndex} recorder={recorder} onSkip={handleSkip} />}

      <div className="text-center text-xs text-slate-500 font-medium">
        🎙️ Speak: <strong className="text-slate-800">"Option 1"</strong>, <strong className="text-slate-800">"Option 2"</strong>, or tell SNEHA what comes next!
      </div>
    </div>
  );
};
