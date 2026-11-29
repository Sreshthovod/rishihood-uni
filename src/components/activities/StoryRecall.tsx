import { usePersonalisedOrder } from '../../hooks/usePersonalisedOrder';
import React, { useState, useEffect, useRef } from 'react';
import { useSneha } from '../../context/SnehaContext';
import { useActivityRecorder } from '../../hooks/useActivityRecorder';
import { ActivityControls } from './ActivityControls';
import { ACTIVITY_LIBRARY } from '../../domain/activityLibrary';
import { ReportContentButton, NoContentAvailable } from './ReportContentButton';
import { contentRef, excludedRefs } from '../../domain/contentExclusion';
import { CULTURAL_STORIES, CulturalStory } from '../../data/culturalStories';
import { voiceService } from '../../services/voiceService';
import { voiceCommandService } from '../../services/voiceCommandService';
import { engagementCollector } from '../../services/activityEngine/EngagementCollector';
import { 
  BookOpen, 
  Volume2, 
  CheckCircle2, 
  Award, 
  RotateCcw, 
  ArrowRight,
  Sparkles,
  HelpCircle
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { getActivityTranslations } from '../../data/activityTranslations';

interface StoryRecallProps {
  onFinish: () => void;
}

const storyOfQuestion = (contentId: string) => contentId.split('#')[0];

export const StoryRecall: React.FC<StoryRecallProps> = ({ onFinish }) => {
  const { profile, recordActivityMetric, activityDifficulty, demoDay, recordActivityResult, contentExclusions } = useSneha();
  const excluded = excludedRefs(contentExclusions, profile.id);
  const loc = getActivityTranslations(profile.primaryLanguage);

  // Filter or prioritize stories matching patient's region/culture
  const currentDiff = activityDifficulty.story_recall || 1;
  const recorder = useActivityRecorder('story_recall');
  const [storyIndex, setStoryIndex] = useState(0);
  // Stories in today's personalised order: one with a question that needed help comes back first,
  // then stories not heard yet (domain/itemHistory.ts; questions are recorded as "<story>#<n>")
  const pool = CULTURAL_STORIES.filter(st => !excluded.has(contentRef.story(st.id)));
  const { items: order } = usePersonalisedOrder('story_recall', pool.map(st => st.id), 1, storyOfQuestion);
  const stories = order.map(o => pool.find(st => st.id === o.id)).filter((st): st is CulturalStory => Boolean(st));
  const currentStory = stories[storyIndex % Math.max(1, stories.length)] as CulturalStory;
  const clueReady = order[storyIndex % Math.max(1, order.length)]?.suggestHint ?? false;

  const [phase, setPhase] = useState<'reading' | 'quiz' | 'completed'>('reading');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [isReadingAloud, setIsReadingAloud] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);

  const startTimeRef = useRef<number>(Date.now());
  const currentQ = currentStory?.questions[questionIndex];

  // When story changes, reset
  useEffect(() => {
    setPhase('reading');
    setQuestionIndex(0);
    setAttempts(0);
    setHintsUsed(0);
    setShowHint(false);
    setFeedback(null);
  }, [storyIndex, currentStory?.id]);

  // Handle phase voice commands
  useEffect(() => {
    if (!currentStory) return; // every story was removed for this patient
    if (phase === 'reading') {
      const prompt = profile.primaryLanguage === 'en'
        ? `Cultural Story: ${currentStory.title}. Say "Listen" to hear the story, or "Start" when you are ready for a friendly question.`
        : `${loc.storyRecall.title}: ${currentStory.title}. ${loc.storyRecall.readySpoken}`;

      voiceCommandService.registerScreenOptions([
        {
          label: loc.storyRecall.readAloudBtn,
          badgeIndex: 1,
          keywords: ['listen', 'read', 'play', 'hear', 'sunao', 'শুনক', 'पढ़ो', 'सुनो', 'ngaithla', '1', 'one', 'ek'],
          action: () => handleReadAloud()
        },
        {
          label: 'Ready / Start',
          badgeIndex: 2,
          keywords: ['ready', 'start', 'begin', 'question', 'সাজু', 'तैयार', 'inpeih', '2', 'two', 'do'],
          action: () => handleStartQuestions()
        }
      ], prompt);

      const timer = setTimeout(() => {
        voiceService.speak(prompt, profile.primaryLanguage, profile.voiceSpeed);
      }, 500);

      return () => {
        clearTimeout(timer);
        voiceCommandService.clearScreenOptions();
      };
    } else if (phase === 'quiz' && currentQ) {
      startTimeRef.current = Date.now();
      recorder.present(`${currentStory.id}:${questionIndex}`, `${currentStory.id}#${questionIndex}`, currentDiff, ACTIVITY_LIBRARY.story_recall.contentVersion);
      setAttempts(0);
      setShowHint(false);
      setFeedback(null);

      const promptText = `${currentQ.question} Option 1: ${currentQ.options[0]}. Option 2: ${currentQ.options[1]}. Say Option 1, Option 2, or speak the answer.`;

      const voiceHandlers = currentQ.options.map((opt, i) => ({
        label: opt,
        badgeIndex: i + 1,
        keywords: [opt, opt.toLowerCase(), `option ${i + 1}`, `number ${i + 1}`],
        action: () => handleSelectOption(i, 'voice')
      }));

      voiceCommandService.registerScreenOptions(voiceHandlers, promptText);

      const timer = setTimeout(() => {
        voiceService.speak(promptText, profile.primaryLanguage, profile.voiceSpeed);
      }, 500);

      return () => {
        clearTimeout(timer);
        voiceCommandService.clearScreenOptions();
      };
    }
  }, [phase, questionIndex, currentStory, profile.primaryLanguage]);

  const handleReadAloud = () => {
    setIsReadingAloud(true);
    voiceService.speak(currentStory.narrative, profile.primaryLanguage, profile.voiceSpeed, () => {
      setIsReadingAloud(false);
      voiceService.speak(loc.storyRecall.readySpoken, profile.primaryLanguage, profile.voiceSpeed);
    });
  };

  const handleStartQuestions = () => {
    voiceService.stopSpeaking();
    setIsReadingAloud(false);
    setPhase('quiz');
  };

  const handleSkip = () => {
    recorder.skip();
    if (questionIndex + 1 < currentStory.questions.length && questionIndex < 1) {
      setQuestionIndex(prev => prev + 1);
    } else {
      recorder.complete();
      setPhase('completed');
    }
  };

  const handleNeedHint = () => {
    if (!currentQ) return;
    recorder.hint();
    setHintsUsed(prev => prev + 1);
    setShowHint(true);
    const hint = `${loc.storyRecall.gentleCluePrefix} ${currentQ.explanation}`;
    voiceService.speak(hint, profile.primaryLanguage, profile.voiceSpeed);
  };

  const handleSelectOption = (index: number, inputMode: 'tap' | 'voice' = 'tap') => {
    if (!currentQ || feedback === 'correct') return;
    recorder.answer(index === currentQ.correctIndex, inputMode);

    const elapsed = Date.now() - startTimeRef.current;
    const newAttempts = attempts + 1;
    setAttempts(newAttempts);

    if (index === currentQ.correctIndex) {
      setFeedback('correct');
      confetti({ particleCount: 35, spread: 55, origin: { y: 0.7 } });

      const praise = loc.storyRecall.praiseSpoken(currentQ.options[index]);
      voiceService.speak(praise, profile.primaryLanguage, profile.voiceSpeed);

      // Record structured engagement result
      const signal = engagementCollector.calculateEngagementSignal(true, elapsed, newAttempts, hintsUsed);
      engagementCollector.recordResult({
        patient_id: profile.id,
        activity_id: `story-${currentStory.id}`,
        activity_type: 'story_recall',
        context_used: currentStory.title,
        difficulty: currentDiff,
        question_number: questionIndex + 1,
        response: currentQ.options[index],
        correct: true,
        response_time: elapsed,
        attempts: newAttempts,
        hints_used: hintsUsed,
        completion: 'completed',
        engagement_signal: signal,
        timestamp: new Date().toISOString()
      });

      // Record to multi-day workflow engine
      recordActivityResult({
        patient_id: profile.id,
        session_id: `day-${demoDay}-session`,
        activity_id: `story-${currentStory.id}`,
        activity_type: 'story_recall',
        content_ids: [currentStory.id],
        difficulty: currentDiff,
        accuracy: newAttempts === 1 ? 100 : 75,
        response_time: elapsed,
        attempts: newAttempts,
        hints_used: hintsUsed,
        completion: 'completed',
        engagement_signal: signal,
        timestamp: new Date().toISOString()
      });

      // Also record to main context
      recordActivityMetric({
        activityType: 'story_recall',
        activityTitle: `Story Recall: ${currentStory.title}`,
        difficultyLevel: currentDiff,
        accuracy: newAttempts === 1 ? 100 : 75,
        completionStatus: 'completed',
        responseTimeMs: elapsed,
        attemptsCount: newAttempts,
        hesitationCount: hintsUsed,
        engagementScore: 90,
        domain: 'narrative_recall',
        notes: `Recalled details from "${currentStory.title}".`
      });

      setTimeout(() => {
        if (questionIndex + 1 < currentStory.questions.length && questionIndex < 1) {
          setQuestionIndex(prev => prev + 1);
        } else {
          recorder.complete();
          setPhase('completed');
        }
      }, 2300);
    } else {
      setFeedback('wrong');
      voiceService.speak(
        loc.storyRecall.tryAgainSpoken,
        profile.primaryLanguage,
        profile.voiceSpeed
      );
    }
  };

  if (phase === 'completed') {
    return (
      <div className="max-w-xl mx-auto p-8 rounded-3xl bg-white/95 backdrop-blur-xl border-3 border-emerald-400 shadow-2xl text-center space-y-6 animate-in zoom-in-95">
        <div className="w-20 h-20 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-lg">
          <Award className="w-10 h-10" />
        </div>
        <h2 className="text-3xl font-black text-slate-900">
          Splendid Remembering!
        </h2>
        <p className="text-base sm:text-lg text-slate-600 font-medium">
          You listened with such attention to our cultural story. Sharing stories keeps memories glowing.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
          <button
            onClick={() => setStoryIndex((prev) => (prev + 1) % Math.max(1, stories.length))}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-base shadow-md transition active:scale-95"
          >
            <RotateCcw className="w-5 h-5" />
            <span>Hear Another Story</span>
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

  if (stories.length === 0) return <NoContentAvailable onFinish={onFinish} />;

  return (
    <div className="max-w-3xl mx-auto p-6 sm:p-8 rounded-3xl bg-white/95 backdrop-blur-xl border-3 border-emerald-300 shadow-2xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-black">
            <BookOpen className="w-5 h-5" />
          </span>
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-900 bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-200">
              {currentStory.regionHint}
            </span>
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
              {currentStory.title}
            </h3>
          </div>
        </div>

        {phase === 'reading' ? (
          <button
            onClick={handleReadAloud}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold border transition ${
              isReadingAloud
                ? 'bg-emerald-600 text-white border-emerald-600 animate-pulse'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-200'
            }`}
          >
            <Volume2 className="w-4 h-4" />
            <span>{isReadingAloud ? '...' : loc.storyRecall.readAloudBtn}</span>
          </button>
        ) : (
          <button
            onClick={() => setPhase('reading')}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
          >
            Review Story
          </button>
        )}
      </div>

      {/* Narrative Card (in reading phase) */}
      {phase === 'reading' && (
        <div className="space-y-6">
          <div className="p-6 sm:p-8 rounded-3xl bg-amber-50/70 border border-amber-200 shadow-inner">
            <p className="text-lg sm:text-xl text-slate-800 leading-relaxed font-serif font-medium">
              "{currentStory.narrative}"
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
            <p className="text-xs sm:text-sm text-slate-500 font-medium">
              🎙️ Say <strong className="text-slate-900">"Listen"</strong> or <strong className="text-slate-900">"Ready"</strong>
            </p>
            <button
              onClick={handleStartQuestions}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-base shadow-md transition active:scale-95"
            >
              <span>{loc.photoRecall.iRememberBtn}</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Quiz Phase */}
      {phase === 'quiz' && currentQ && (
        <div className="space-y-6">
          <div className="p-5 rounded-3xl bg-emerald-50 border-2 border-emerald-200">
            <span className="text-xs font-bold text-emerald-800 uppercase">Question {questionIndex + 1}</span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 leading-snug">
              {currentQ.question}
            </h2>
          </div>

          {/* Feedback message */}
          {feedback === 'correct' && (
            <div className="p-4 rounded-2xl bg-emerald-100 border-2 border-emerald-400 text-emerald-950 font-black text-lg flex items-center justify-center gap-2">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
              <span>Very Good! You remembered accurately!</span>
            </div>
          )}

          {feedback === 'wrong' && (
            <div className="p-3.5 rounded-2xl bg-amber-100 border-2 border-amber-300 text-amber-950 font-bold text-sm flex items-center justify-center gap-2">
              <span>That's okay, let's try once more!</span>
            </div>
          )}

          {showHint && (
            <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 text-sm font-semibold">
              💡 <strong>Gentle Clue:</strong> {currentQ.explanation}
            </div>
          )}

          {/* Large Touch Options */}
          <div className="grid grid-cols-1 gap-3.5">
            {currentQ.options.slice(0, currentDiff === 1 ? 2 : 4).map((opt, idx) => {
              const badgeIndex = idx + 1;
              return (
                <button
                  key={idx}
                  disabled={feedback === 'correct'}
                  onClick={() => handleSelectOption(idx)}
                  className="w-full min-h-[64px] p-4 sm:p-5 rounded-3xl bg-white hover:bg-emerald-50 active:bg-emerald-100 border-3 border-slate-200 hover:border-emerald-500 text-slate-900 font-black text-lg sm:text-xl flex items-center justify-start gap-4 shadow-xs transition active:scale-95 text-left cursor-pointer"
                >
                  <span className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-900 flex items-center justify-center text-lg font-black border border-emerald-300 flex-shrink-0">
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
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition ${clueReady ? 'ring-2 ring-amber-300' : ''}`}
              >
                <HelpCircle className="w-4 h-4" />
                <span>{clueReady ? 'A clue is ready if you would like it' : 'Hear a gentle clue'}</span>
              </button>
            </div>
          )}

          {feedback !== 'correct' && <ActivityControls key={`${currentStory.id}:${questionIndex}`} recorder={recorder} onSkip={handleSkip} />}

          <ReportContentButton key={currentStory.id} contentRef={contentRef.story(currentStory.id)} />

          <div className="text-center text-xs text-slate-500 font-medium">
            🎙️ Speak: <strong className="text-slate-800">"Option 1"</strong>, <strong className="text-slate-800">"Option 2"</strong>, or say your answer!
          </div>
        </div>
      )}
    </div>
  );
};
