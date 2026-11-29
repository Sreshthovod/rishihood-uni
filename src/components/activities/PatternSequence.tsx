import { usePersonalisedOrder } from '../../hooks/usePersonalisedOrder';
import React, { useState, useEffect, useRef } from 'react';
import { useSneha } from '../../context/SnehaContext';
import { useActivityRecorder } from '../../hooks/useActivityRecorder';
import { ActivityControls } from './ActivityControls';
import { ACTIVITY_LIBRARY } from '../../domain/activityLibrary';
import { ReportContentButton, NoContentAvailable } from './ReportContentButton';
import { contentRef, excludedRefs } from '../../domain/contentExclusion';
import { voiceService } from '../../services/voiceService';
import { voiceCommandService } from '../../services/voiceCommandService';
import { engagementCollector } from '../../services/activityEngine/EngagementCollector';
import { getActivityTranslations } from '../../data/activityTranslations';
import { 
  ListOrdered, 
  CheckCircle2, 
  Award, 
  RotateCcw, 
  ArrowRight,
  HelpCircle,
  Volume2
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface PatternSequenceProps {
  onFinish: () => void;
}

interface SimpleSequencePattern {
  id: string;
  difficulty: 1 | 2 | 3;
  theme: string;
  sequence: string[]; // e.g. ["1", "2", "3"]
  missingItem: string; // "4"
  distractors: string[]; // ["5", "2", "1"]
  spokenHint: string;
}

export const SEQUENCES: SimpleSequencePattern[] = [
  // Easy (Difficulty 1) - Numbers and Natural Cycles
  {
    id: 'seq-num-easy',
    difficulty: 1,
    theme: 'Counting Steps',
    sequence: ['1', '2', '3'],
    missingItem: '4',
    distractors: ['6', '1'],
    spokenHint: 'Count gently from one: one, two, three, and then comes four.'
  },
  {
    id: 'seq-nature-easy',
    difficulty: 1,
    theme: 'Daylight Sequence',
    sequence: ['🌅 Sunrise', '☀️ Midday Sun', '🌇 Sunset'],
    missingItem: '🌙 Peaceful Night',
    distractors: ['☀️ Hot Afternoon', '🌧️ Rainy Afternoon'],
    spokenHint: 'After the evening sunset, the sky fills with stars and the peaceful night.'
  },
  // Medium (Difficulty 2) - Alternating Patterns
  {
    id: 'seq-letter-med',
    difficulty: 2,
    theme: 'Friendly Rhythm',
    sequence: ['A', 'B', 'A'],
    missingItem: 'B',
    distractors: ['C', 'D'],
    spokenHint: 'Notice how it goes back and forth: A, then B, then A, and next is B.'
  },
  {
    id: 'seq-tea-med',
    difficulty: 2,
    theme: 'Tea Preparation Steps',
    sequence: ['Boiling Water', 'Adding Tea Leaves', 'Steeping Warmly'],
    missingItem: 'Sipping Hot Chai',
    distractors: ['Washing Dishes', 'Buying Groceries'],
    spokenHint: 'Once the aromatic tea is brewed, we pour it into cups to sip warmly.'
  },
  // Hard (Difficulty 3)
  {
    id: 'seq-step-hard',
    difficulty: 3,
    theme: 'Seasonal Harmony',
    sequence: ['Spring Flowers', 'Summer Sun', 'Autumn Leaves'],
    missingItem: 'Winter Chill',
    distractors: ['Spring Breeze', 'Summer Heat'],
    spokenHint: 'After the autumn leaves fall, comes the crisp winter chill.'
  }
];

export const PatternSequence: React.FC<PatternSequenceProps> = ({ onFinish }) => {
  const { profile, recordActivityMetric, activityDifficulty, demoDay, recordActivityResult, contentExclusions } = useSneha();
  const excluded = excludedRefs(contentExclusions, profile.id);

  const currentDiff = (activityDifficulty.pattern_sequence || 1) as 1 | 2 | 3;
  const recorder = useActivityRecorder('pattern_sequence');
  // Patterns at today's level come before easier ones; then today's personalised order (domain/itemHistory.ts)
  const levelPool = SEQUENCES
    .filter(s => s.difficulty <= currentDiff && !excluded.has(contentRef.pattern(s.id)))
    .sort((a, b) => Number(b.difficulty === currentDiff) - Number(a.difficulty === currentDiff));
  const { items: order } = usePersonalisedOrder('pattern_sequence', levelPool.map(s => s.id), 2);
  const suitablePool = order.map(o => levelPool.find(s => s.id === o.id)).filter((s): s is SimpleSequencePattern => Boolean(s));
  const [patternIndex, setPatternIndex] = useState(0);
  const currentPattern = suitablePool[patternIndex % Math.max(1, suitablePool.length)] as SimpleSequencePattern;
  const clueReady = order[patternIndex % Math.max(1, order.length)]?.suggestHint ?? false;

  const [phase, setPhase] = useState<'puzzle' | 'completed'>('puzzle');
  const [options, setOptions] = useState<string[]>([]);
  const [attempts, setAttempts] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);

  const startTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    if (!currentPattern) return; // every pattern was removed for this patient
    startTimeRef.current = Date.now();
    recorder.present(`${patternIndex}:${currentPattern.id}`, currentPattern.id, currentDiff, ACTIVITY_LIBRARY.pattern_sequence.contentVersion);
    setAttempts(0);
    setHintsUsed(0);
    setShowHint(false);
    setFeedback(null);

    const generated = [currentPattern.missingItem, ...currentPattern.distractors].sort(() => 0.5 - Math.random());
    setOptions(generated);

    const loc = getActivityTranslations(profile.primaryLanguage);
    const questionSpoken = `${loc.patternSequence.questionSpoken} Option 1: ${generated[0]}. Option 2: ${generated[1]}.`;

    const voiceHandlers = generated.map((opt, i) => ({
      label: opt,
      badgeIndex: i + 1,
      keywords: [opt, opt.toLowerCase(), `option ${i + 1}`, `number ${i + 1}`, 'pehla', 'dusra', '১', '২'],
      action: () => handleSelectOption(opt, 'voice')
    }));

    voiceCommandService.registerScreenOptions(voiceHandlers, questionSpoken);

    const timer = setTimeout(() => {
      voiceService.speak(questionSpoken, profile.primaryLanguage, profile.voiceSpeed);
    }, 450);

    return () => {
      clearTimeout(timer);
      voiceCommandService.clearScreenOptions();
    };
  }, [patternIndex, currentPattern?.id, currentDiff, profile.primaryLanguage]);

  const handleNeedHint = () => {
    recorder.hint();
    setHintsUsed(prev => prev + 1);
    setShowHint(true);
    const loc = getActivityTranslations(profile.primaryLanguage);
    voiceService.speak(`${loc.patternSequence.cluePrefix} ${currentPattern.spokenHint}`, profile.primaryLanguage, profile.voiceSpeed);
  };

  const handleSelectOption = (selected: string, inputMode: 'tap' | 'voice' = 'tap') => {
    if (feedback === 'correct') return;
    recorder.answer(selected === currentPattern.missingItem, inputMode);

    const elapsed = Date.now() - startTimeRef.current;
    const newAttempts = attempts + 1;
    setAttempts(newAttempts);

    if (selected === currentPattern.missingItem) {
      setFeedback('correct');
      confetti({ particleCount: 35, spread: 55, origin: { y: 0.7 } });

      const loc = getActivityTranslations(profile.primaryLanguage);
      const praise = loc.patternSequence.praiseSpoken(currentPattern.missingItem);
      voiceService.speak(praise, profile.primaryLanguage, profile.voiceSpeed);

      // Record structured result
      const signal = engagementCollector.calculateEngagementSignal(true, elapsed, newAttempts, hintsUsed);
      engagementCollector.recordResult({
        patient_id: profile.id,
        activity_id: `seq-${currentPattern.id}`,
        activity_type: 'pattern_sequence',
        context_used: currentPattern.theme,
        difficulty: currentDiff,
        question_number: patternIndex + 1,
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
        activity_id: `seq-${currentPattern.id}`,
        activity_type: 'pattern_sequence',
        content_ids: [currentPattern.id],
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
        activityType: 'pattern_sequence',
        activityTitle: `Pattern Sequence: ${currentPattern.theme}`,
        difficultyLevel: currentDiff,
        accuracy: newAttempts === 1 ? 100 : 75,
        completionStatus: 'completed',
        responseTimeMs: elapsed,
        attemptsCount: newAttempts,
        hesitationCount: hintsUsed,
        engagementScore: 90,
        domain: 'executive_function',
        notes: `Identified sequence completion for ${currentPattern.theme}.`
      });

      setTimeout(() => {
        if (patternIndex + 1 < suitablePool.length && patternIndex < 1) {
          setPatternIndex(prev => prev + 1);
        } else {
          recorder.complete();
          setPhase('completed');
        }
      }, 2300);
    } else {
      setFeedback('wrong');
      voiceService.speak(
        "That's okay, let's take a calm look at the order and try once more.",
        profile.primaryLanguage,
        profile.voiceSpeed
      );
    }
  };

  const handleSkip = () => {
    recorder.skip();
    if (patternIndex + 1 < suitablePool.length && patternIndex < 1) {
      setPatternIndex(prev => prev + 1);
    } else {
      recorder.complete();
      setPhase('completed');
    }
  };

  const handleRepeatQuestion = () => {
    const sequenceSpoken = currentPattern.sequence.join(', then ');
    const spoken = `What comes next after ${sequenceSpoken}? Tap a button or say your answer.`;
    voiceService.speak(spoken, profile.primaryLanguage, profile.voiceSpeed);
  };

  if (phase === 'completed') {
    return (
      <div className="max-w-xl mx-auto p-8 rounded-3xl bg-white/95 backdrop-blur-xl border-3 border-emerald-400 shadow-2xl text-center space-y-6 animate-in zoom-in-95">
        <div className="w-20 h-20 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-lg">
          <Award className="w-10 h-10" />
        </div>
        <h2 className="text-3xl font-black text-slate-900">
          Very Good! Pattern Solved!
        </h2>
        <p className="text-base sm:text-lg text-slate-600 font-medium">
          You connected the sequence with such clear attention. Rhythm and patterns keep our thoughts organized.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
          <button
            onClick={() => { setPatternIndex(0); setPhase('puzzle'); }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-base shadow-md transition active:scale-95"
          >
            <RotateCcw className="w-5 h-5" />
            <span>Try Another Pattern</span>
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

  if (suitablePool.length === 0) return <NoContentAvailable onFinish={onFinish} />;

  return (
    <div className="max-w-2xl mx-auto p-6 sm:p-8 rounded-3xl bg-white/95 backdrop-blur-xl border-3 border-purple-300 shadow-2xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center font-black">
            <ListOrdered className="w-5 h-5" />
          </span>
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-purple-900 bg-purple-100 px-2.5 py-0.5 rounded-full border border-purple-200">
              {currentPattern.theme}
            </span>
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
              What Comes Next?
            </h3>
          </div>
        </div>

        <button
          onClick={handleRepeatQuestion}
          className="p-2.5 rounded-full bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 transition"
          title="Repeat Question"
        >
          <Volume2 className="w-6 h-6" />
        </button>
      </div>

      {/* Visual Sequence Card */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-purple-50 to-pink-50 border-2 border-purple-200 space-y-4">
        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 py-2">
          {currentPattern.sequence.map((step, idx) => (
            <React.Fragment key={idx}>
              <div className="px-4 sm:px-6 py-3.5 rounded-2xl bg-white shadow-md border-2 border-purple-200 font-black text-xl sm:text-2xl text-purple-900">
                {step}
              </div>
              <span className="text-purple-400 font-black text-xl">→</span>
            </React.Fragment>
          ))}
          <div className="px-5 sm:px-7 py-3.5 rounded-2xl bg-purple-600 text-white font-black text-2xl shadow-lg border-2 border-purple-700 animate-pulse">
            ?
          </div>
        </div>
      </div>

      {/* Feedback Messages */}
      {feedback === 'correct' && (
        <div className="p-4 rounded-2xl bg-emerald-100 border-2 border-emerald-400 text-emerald-950 font-black text-lg flex items-center justify-center gap-2">
          <CheckCircle2 className="w-6 h-6 text-emerald-600" />
          <span>Very Good! That is the right step!</span>
        </div>
      )}

      {feedback === 'wrong' && (
        <div className="p-3.5 rounded-2xl bg-amber-100 border-2 border-amber-300 text-amber-950 font-bold text-sm flex items-center justify-center gap-2">
          <span>That's okay, let's look closely and try once more!</span>
        </div>
      )}

      {showHint && (
        <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 text-sm font-semibold">
          💡 <strong>Gentle Clue:</strong> {currentPattern.spokenHint}
        </div>
      )}

      {/* Large Elderly Fallback Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
        {options.map((opt, idx) => {
          const badgeIndex = idx + 1;
          return (
            <button
              key={idx}
              disabled={feedback === 'correct'}
              onClick={() => handleSelectOption(opt)}
              className="w-full min-h-[64px] p-4 sm:p-5 rounded-3xl bg-white hover:bg-purple-50 active:bg-purple-100 border-3 border-slate-200 hover:border-purple-500 text-slate-900 font-black text-lg sm:text-xl flex items-center justify-start gap-4 shadow-xs transition active:scale-95 text-left cursor-pointer"
            >
              <span className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-900 flex items-center justify-center text-lg font-black border border-purple-300 flex-shrink-0">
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
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-purple-900 bg-purple-50 hover:bg-purple-100 border border-purple-200 transition ${clueReady ? 'ring-2 ring-amber-300' : ''}`}
          >
            <HelpCircle className="w-4 h-4" />
            <span>{clueReady ? 'A clue is ready if you would like it' : 'Need a gentle clue?'}</span>
          </button>
        </div>
      )}

      {feedback !== 'correct' && <ActivityControls key={`${patternIndex}:${currentPattern.id}`} recorder={recorder} onSkip={handleSkip} />}

      <ReportContentButton key={currentPattern.id} contentRef={contentRef.pattern(currentPattern.id)} />

      <div className="text-center text-xs text-slate-500 font-medium">
        🎙️ Speak: <strong className="text-slate-800">"Option 1"</strong>, <strong className="text-slate-800">"Option 2"</strong>, or say what comes next!
      </div>
    </div>
  );
};
