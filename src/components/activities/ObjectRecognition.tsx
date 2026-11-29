import { usePersonalisedOrder } from '../../hooks/usePersonalisedOrder';
import React, { useState, useEffect, useRef } from 'react';
import { useSneha } from '../../context/SnehaContext';
import { useActivityRecorder } from '../../hooks/useActivityRecorder';
import { ActivityControls } from './ActivityControls';
import { ACTIVITY_LIBRARY } from '../../domain/activityLibrary';
import { ReportContentButton, NoContentAvailable } from './ReportContentButton';
import { contentRef, excludedRefs } from '../../domain/contentExclusion';
import { OBJECT_ITEMS, VisualObjectItem } from '../../data/culturalStories';
import { voiceService } from '../../services/voiceService';
import { voiceCommandService } from '../../services/voiceCommandService';
import { engagementCollector } from '../../services/activityEngine/EngagementCollector';
import { getActivityTranslations } from '../../data/activityTranslations';
import { 
  Coffee, 
  Radio, 
  Bell, 
  Shirt, 
  Glasses, 
  Umbrella,
  Scissors,
  HelpCircle, 
  CheckCircle2, 
  Award, 
  RotateCcw, 
  ArrowRight,
  Volume2
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface ObjectRecognitionProps {
  onFinish: () => void;
}

export const ObjectRecognition: React.FC<ObjectRecognitionProps> = ({ onFinish }) => {
  const { profile, recordActivityMetric, activityDifficulty, demoDay, recordActivityResult, contentExclusions } = useSneha();
  const excluded = excludedRefs(contentExclusions, profile.id);

  const currentDiff = activityDifficulty.object_recognition || 1;
  const recorder = useActivityRecorder('object_recognition');
  const [itemIndex, setItemIndex] = useState(0);
  const [phase, setPhase] = useState<'recognize' | 'completed'>('recognize');
  const [options, setOptions] = useState<string[]>([]);
  const [attempts, setAttempts] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);

  const startTimeRef = useRef<number>(Date.now());
  // Items reported as wrong or upsetting are removed for this patient; the rest are ordered for
  // today from how each one went before (domain/itemHistory.ts)
  const pool = OBJECT_ITEMS.filter(i => !excluded.has(contentRef.object(i.id)));
  const { items: order } = usePersonalisedOrder('object_recognition', pool.map(i => i.id), 3);
  const items = order.map(o => pool.find(i => i.id === o.id)).filter((i): i is VisualObjectItem => Boolean(i));
  const currentItem = (items[itemIndex] || items[0]) as VisualObjectItem;
  const clueReady = order[itemIndex]?.suggestHint ?? false;

  useEffect(() => {
    if (!currentItem) return;

    startTimeRef.current = Date.now();
    recorder.present(`${itemIndex}:${currentItem.id}`, currentItem.id, currentDiff, ACTIVITY_LIBRARY.object_recognition.contentVersion);
    setAttempts(0);
    setHintsUsed(0);
    setShowHint(false);
    setFeedback(null);

    const correctName = currentItem.name;
    const otherNames = items.filter(i => i.id !== currentItem.id).map(i => i.name);
    const candidateDistractors = otherNames.slice(0, currentDiff === 1 ? 1 : currentDiff === 2 ? 2 : 3);
    const generated = [correctName, ...candidateDistractors].sort(() => 0.5 - Math.random());
    setOptions(generated);

    const loc = getActivityTranslations(profile.primaryLanguage);
    const questionSpoken = `${loc.objectRecognition.questionSpoken} Option 1: ${generated[0]}. Option 2: ${generated[1]}.`;

    const voiceHandlers = generated.map((opt, i) => ({
      label: opt,
      badgeIndex: i + 1,
      keywords: [opt, opt.toLowerCase(), `option ${i + 1}`, `number ${i + 1}`, 'pehla', 'dusra', '১', '২'],
      action: () => handleSelectOption(opt, correctName, 'voice')
    }));

    voiceCommandService.registerScreenOptions(voiceHandlers, questionSpoken);

    const timer = setTimeout(() => {
      voiceService.speak(questionSpoken, profile.primaryLanguage, profile.voiceSpeed);
    }, 450);

    return () => {
      clearTimeout(timer);
      voiceCommandService.clearScreenOptions();
    };
  }, [itemIndex, currentItem?.id, currentDiff, profile.primaryLanguage]);

  const renderItemIcon = (iconName: string) => {
    const props = { className: "w-28 h-28 sm:w-36 sm:h-36 text-blue-800" };
    switch (iconName) {
      case 'coffee': return <Coffee {...props} />;
      case 'umbrella': return <Umbrella {...props} />;
      case 'comb': return <Scissors {...props} />;
      case 'radio': return <Radio {...props} />;
      case 'bell': return <Bell {...props} />;
      case 'shirt': return <Shirt {...props} />;
      default: return <Glasses {...props} />;
    }
  };

  const handleNeedHint = () => {
    if (!currentItem) return;
    recorder.hint();
    setHintsUsed(prev => prev + 1);
    setShowHint(true);
    const clue = `Gentle clue: ${currentItem.hint1}. ${currentItem.hint2}`;
    voiceService.speak(clue, profile.primaryLanguage, profile.voiceSpeed);
  };

  const handleSelectOption = (selected: string, targetName = currentItem.name, inputMode: 'tap' | 'voice' = 'tap') => {
    if (feedback === 'correct') return;
    recorder.answer(selected === targetName, inputMode);

    const elapsed = Date.now() - startTimeRef.current;
    const newAttempts = attempts + 1;
    setAttempts(newAttempts);

    if (selected === targetName) {
      setFeedback('correct');
      confetti({ particleCount: 35, spread: 55, origin: { y: 0.7 } });

      const loc = getActivityTranslations(profile.primaryLanguage);
      const praise = loc.objectRecognition.praiseSpoken(currentItem.name);
      voiceService.speak(praise, profile.primaryLanguage, profile.voiceSpeed);

      // Record structured result
      const signal = engagementCollector.calculateEngagementSignal(true, elapsed, newAttempts, hintsUsed);
      engagementCollector.recordResult({
        patient_id: profile.id,
        activity_id: `obj-${currentItem.id}`,
        activity_type: 'object_recognition',
        context_used: currentItem.category,
        difficulty: currentDiff,
        question_number: itemIndex + 1,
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
        activity_id: `obj-${currentItem.id}`,
        activity_type: 'object_recognition',
        content_ids: [currentItem.id],
        difficulty: currentDiff,
        accuracy: newAttempts === 1 ? 100 : 75,
        response_time: elapsed,
        attempts: newAttempts,
        hints_used: hintsUsed,
        completion: 'completed',
        engagement_signal: signal,
        timestamp: new Date().toISOString()
      });

      // Record context metric
      recordActivityMetric({
        activityType: 'object_recognition',
        activityTitle: `Object Naming: ${currentItem.name}`,
        difficultyLevel: currentDiff,
        accuracy: newAttempts === 1 ? 100 : 75,
        completionStatus: 'completed',
        responseTimeMs: elapsed,
        attemptsCount: newAttempts,
        hesitationCount: hintsUsed,
        engagementScore: 92,
        domain: 'object_naming',
        notes: `Recognized ${currentItem.name}.`
      });

      setTimeout(() => {
        if (itemIndex + 1 < items.length && itemIndex < 2) {
          setItemIndex(prev => prev + 1);
        } else {
          recorder.complete();
          setPhase('completed');
        }
      }, 2300);
    } else {
      setFeedback('wrong');
      const loc = getActivityTranslations(profile.primaryLanguage);
      voiceService.speak(
        loc.objectRecognition.tryAgainSpoken,
        profile.primaryLanguage,
        profile.voiceSpeed
      );
    }
  };

  const handleSkip = () => {
    recorder.skip();
    if (itemIndex + 1 < items.length && itemIndex < 2) {
      setItemIndex(prev => prev + 1);
    } else {
      recorder.complete();
      setPhase('completed');
    }
  };

  const handleRepeatQuestion = () => {
    if (!currentItem) return;
    const loc = getActivityTranslations(profile.primaryLanguage);
    const spoken = `${loc.objectRecognition.questionSpoken} Option 1: ${options[0] || ''}. Option 2: ${options[1] || ''}.`;
    voiceService.speak(spoken, profile.primaryLanguage, profile.voiceSpeed);
  };

  if (phase === 'completed') {
    return (
      <div className="max-w-xl mx-auto p-8 rounded-3xl bg-white/95 backdrop-blur-xl border-3 border-emerald-400 shadow-2xl text-center space-y-6 animate-in zoom-in-95">
        <div className="w-20 h-20 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-lg">
          <Award className="w-10 h-10" />
        </div>
        <h2 className="text-3xl font-black text-slate-900">
          Very Good! Clear Recognition!
        </h2>
        <p className="text-base sm:text-lg text-slate-600 font-medium">
          You recognized the familiar everyday objects with such ease. Familiar things bring fond memories.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
          <button
            onClick={() => { setItemIndex(0); setPhase('recognize'); }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-base shadow-md transition active:scale-95"
          >
            <RotateCcw className="w-5 h-5" />
            <span>Practice More Objects</span>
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

  if (items.length === 0) return <NoContentAvailable onFinish={onFinish} />;

  return (
    <div className="max-w-2xl mx-auto p-6 sm:p-8 rounded-3xl bg-white/95 backdrop-blur-xl border-3 border-blue-400 shadow-2xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div>
          <span className="text-xs font-black uppercase tracking-wider text-blue-900 bg-blue-100 px-3 py-1 rounded-full border border-blue-200">
            🎙️ Voice &amp; Touch Active
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
            What is this familiar object?
          </h2>
        </div>
        <button
          onClick={handleRepeatQuestion}
          className="p-2.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 transition"
          title="Repeat Question"
        >
          <Volume2 className="w-6 h-6" />
        </button>
      </div>

      {/* Large Object Showcase Card */}
      <div className="flex flex-col items-center justify-center p-8 rounded-3xl bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-blue-200 shadow-inner">
        <div className="p-6 rounded-3xl bg-white shadow-md border-2 border-blue-100 flex items-center justify-center">
          {renderItemIcon(currentItem.svgIcon)}
        </div>
        <p className="text-xs font-bold text-blue-800 uppercase tracking-wider mt-4">
          {currentItem.category}
        </p>
      </div>

      {/* Feedback Messages */}
      {feedback === 'correct' && (
        <div className="p-4 rounded-2xl bg-emerald-100 border-2 border-emerald-400 text-emerald-950 font-black text-lg flex items-center justify-center gap-2">
          <CheckCircle2 className="w-6 h-6 text-emerald-600" />
          <span>Very Good! That is the {currentItem.name}!</span>
        </div>
      )}

      {feedback === 'wrong' && (
        <div className="p-3.5 rounded-2xl bg-amber-100 border-2 border-amber-300 text-amber-950 font-bold text-sm flex items-center justify-center gap-2">
          <span>That's okay, let's look closely and try once more!</span>
        </div>
      )}

      {showHint && (
        <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 text-sm font-semibold">
          💡 <strong>Gentle Clue:</strong> {currentItem.hint1}
        </div>
      )}

      {/* Large Touch Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
        {options.map((opt, idx) => {
          const badgeIndex = idx + 1;
          return (
            <button
              key={idx}
              disabled={feedback === 'correct'}
              onClick={() => handleSelectOption(opt)}
              className="w-full min-h-[64px] p-4 sm:p-5 rounded-3xl bg-white hover:bg-blue-50 active:bg-blue-100 border-3 border-slate-200 hover:border-blue-500 text-slate-900 font-black text-lg sm:text-xl flex items-center justify-start gap-4 shadow-xs transition active:scale-95 text-left cursor-pointer"
            >
              <span className="w-10 h-10 rounded-2xl bg-blue-100 text-blue-900 flex items-center justify-center text-lg font-black border border-blue-300 flex-shrink-0">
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
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition ${clueReady ? 'ring-2 ring-amber-300' : ''}`}
          >
            <HelpCircle className="w-4 h-4" />
            <span>{clueReady ? 'A clue is ready if you would like it' : 'Need a gentle clue?'}</span>
          </button>
        </div>
      )}

      {feedback !== 'correct' && <ActivityControls key={`${itemIndex}:${currentItem.id}`} recorder={recorder} onSkip={handleSkip} />}

      <ReportContentButton key={currentItem.id} contentRef={contentRef.object(currentItem.id)} />

      <div className="text-center text-xs text-slate-500 font-medium">
        🎙️ Speak: <strong className="text-slate-800">"Option 1"</strong>, <strong className="text-slate-800">"Option 2"</strong>, or say the item name!
      </div>
    </div>
  );
};
