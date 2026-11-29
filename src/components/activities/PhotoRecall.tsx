import { usePersonalisedOrder } from '../../hooks/usePersonalisedOrder';
import React, { useState, useEffect, useRef } from 'react';
import { useSneha } from '../../context/SnehaContext';
import { useActivityRecorder } from '../../hooks/useActivityRecorder';
import { ActivityControls } from './ActivityControls';
import { ACTIVITY_LIBRARY } from '../../domain/activityLibrary';
import { usableForActivities } from '../../domain/memoryBank';
import { MediaImage } from '../common/MediaImage';
import { voiceService } from '../../services/voiceService';
import { voiceCommandService } from '../../services/voiceCommandService';
import { difficultyManager } from '../../services/activityEngine/DifficultyManager';
import { engagementCollector } from '../../services/activityEngine/EngagementCollector';
import { getActivityTranslations } from '../../data/activityTranslations';
import { 
  Eye, 
  HelpCircle, 
  CheckCircle2, 
  Award, 
  Volume2, 
  RotateCcw, 
  Sparkles,
  ArrowRight,
  Clock
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface PhotoRecallProps {
  onFinish: () => void;
}

type Phase = 'observe' | 'recall' | 'completed';

export const PhotoRecall: React.FC<PhotoRecallProps> = ({ onFinish }) => {
  const { 
    profile, 
    recordActivityMetric, 
    activityDifficulty, 
 
    memoryBank,
    sessionContext, 
    demoDay, 
    recordActivityResult 
  } = useSneha();

  // Current difficulty (1: 2 images, 2: 3 images, 3: 4 images)
  const currentDiff = activityDifficulty.photo_recall || 1;
  const recorder = useActivityRecorder('photo_recall');
  const roundRef = useRef(0);
  const targetImageCount = difficultyManager.getPhotoRecallItemCount(currentDiff);
  const observationDurationMs = difficultyManager.getObservationDuration(currentDiff);

  // Only caregiver-confirmed Memory Bank photos and family members with a real photo.
  // Never a placeholder: asking someone to name a stranger as family would be harmful.
  const memoryPhotos = usableForActivities(memoryBank, profile.id)
    .filter(m => m.media_id)
    .map(m => ({
      id: m.id,
      name: m.person_name || m.title,
      relation: m.relationship || m.title,
      mediaId: m.media_id,
      photoUrl: '',
      location: m.description
    }));

  const familyPhotos = (profile.familyMembers || [])
    .filter(f => f.photoMediaId || f.photoUrl)
    .map(f => ({
      id: f.id,
      name: f.name,
      relation: f.relation,
      mediaId: f.photoMediaId ?? null,
      photoUrl: f.photoUrl,
      location: f.location || 'Home'
    }));

  // If sessionContext exists (e.g. "Tea Garden"), prioritize matching memory!
  const contextualPhotos = sessionContext && sessionContext.context_value
    ? memoryPhotos.filter(m => m.name.toLowerCase().includes(sessionContext.context_value.toLowerCase()))
    : [];

  const memberPool = [...contextualPhotos, ...memoryPhotos, ...familyPhotos]
    .filter((v, i, a) => a.findIndex(t => t.id === v.id) === i);

  // Which photo to ask about: today's personalised order (domain/itemHistory.ts). A photo that
  // needed a clue comes back the next day; familiar ones return after longer gaps.
  const { items: photoOrder } = usePersonalisedOrder('photo_recall', memberPool.map(m => m.id), 1);
  const [clueReady, setClueReady] = useState(false);

  // Pick N items to show during observation
  const [observedItems, setObservedItems] = useState<typeof memberPool>([]);
  const [targetItem, setTargetItem] = useState<typeof memberPool[0] | null>(null);
  const [options, setOptions] = useState<string[]>([]);

  const [phase, setPhase] = useState<Phase>('observe');
  const [observationProgress, setObservationProgress] = useState(100);
  const [attempts, setAttempts] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);

  const startTimeRef = useRef<number>(Date.now());
  const timerRef = useRef<any>(null);

  // Setup round
  const startNewRound = () => {
    if (memberPool.length === 0) return; // nothing to show yet; see the empty state below
    roundRef.current += 1;
    setPhase('observe');
    setObservationProgress(100);
    setAttempts(0);
    setHintsUsed(0);
    setShowHint(false);
    setFeedback(null);

    // Target: a photo linked to the current conversation topic first, else the next in today's
    // personalised order. The other photos shown are the next ones in that order, in shuffled positions.
    const ranked = photoOrder.map(o => memberPool.find(m => m.id === o.id)).filter((m): m is (typeof memberPool)[number] => Boolean(m));
    const pick = ranked.length ? ranked : memberPool;
    const chosenTarget = (roundRef.current === 1 && contextualPhotos[0]) || pick[(roundRef.current - 1) % pick.length];
    const companions = pick.filter(m => m.id !== chosenTarget.id).slice(0, Math.max(0, targetImageCount - 1));
    const selected = [chosenTarget, ...companions].sort(() => 0.5 - Math.random());
    setObservedItems(selected);
    setTargetItem(chosenTarget);
    setClueReady(photoOrder.find(o => o.id === chosenTarget.id)?.suggestHint ?? false);

    // Prepare touch options (including the correct one + distractors)
    const otherNames = memberPool
      .filter(m => m.id !== chosenTarget.id)
      .map(m => m.relation || m.name);
    const distractorPool = ['Daughter', 'Grandson', 'Son', 'Wife', 'Brother', 'Sister', 'Nephew'];
    const extraDistractors = distractorPool.filter(d => d !== chosenTarget.relation && !otherNames.includes(d));
    const combinedDistractors = Array.from(new Set([...otherNames, ...extraDistractors])).slice(0, currentDiff === 1 ? 2 : 3);
    const generatedOptions = [chosenTarget.relation || chosenTarget.name, ...combinedDistractors].sort(() => 0.5 - Math.random());
    setOptions(generatedOptions);

    const loc = getActivityTranslations(profile.primaryLanguage);

    // Spoken prompt for observation phase in selected language
    const observeMsg = loc.photoRecall.observeSpoken(selected.length);
    voiceService.speak(observeMsg, profile.primaryLanguage, profile.voiceSpeed);

    // Countdown observation timer
    const intervalMs = 100;
    const totalSteps = observationDurationMs / intervalMs;
    let currentStep = totalSteps;

    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      currentStep -= 1;
      setObservationProgress(Math.max(0, (currentStep / totalSteps) * 100));
      if (currentStep <= 0) {
        clearInterval(timerRef.current);
        transitionToRecall(chosenTarget, generatedOptions);
      }
    }, intervalMs);
  };

  // Transition from Observe to Recall (Hiding images and asking question)
  const transitionToRecall = (chosen: typeof memberPool[0], opts: string[]) => {
    setPhase('recall');
    startTimeRef.current = Date.now();
    recorder.present(`round-${roundRef.current}`, chosen.id, currentDiff, ACTIVITY_LIBRARY.photo_recall.contentVersion);

    const loc = getActivityTranslations(profile.primaryLanguage);
    const questionSpoken = loc.photoRecall.recallQuestionSpoken(opts[0], opts[1]);

    // Register voice options
    const voiceHandlers = opts.map((opt, i) => ({
      label: opt,
      badgeIndex: i + 1,
      keywords: [opt, opt.toLowerCase(), `option ${i + 1}`, `number ${i + 1}`, 'pehla', 'dusra', '১', '২'],
      action: () => handleSelectOption(opt, chosen, 'voice')
    }));

    voiceCommandService.registerScreenOptions(voiceHandlers, questionSpoken);

    setTimeout(() => {
      voiceService.speak(questionSpoken, profile.primaryLanguage, profile.voiceSpeed);
    }, 400);
  };

  // Start round on initial mount
  useEffect(() => {
    startNewRound();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      voiceCommandService.clearScreenOptions();
      voiceService.stopSpeaking();
    };
  }, [currentDiff, profile.primaryLanguage]);

  const handleSkipObservation = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (targetItem) {
      transitionToRecall(targetItem, options);
    }
  };

  const handleNeedHint = () => {
    if (!targetItem) return;
    recorder.hint();
    setHintsUsed(prev => prev + 1);
    setShowHint(true);
    const loc = getActivityTranslations(profile.primaryLanguage);
    const clue = loc.photoRecall.hintSpoken;
    voiceService.speak(clue, profile.primaryLanguage, profile.voiceSpeed);
  };

  const handleSelectOption = (selected: string, chosenItem = targetItem, inputMode: 'tap' | 'voice' = 'tap') => {
    if (!chosenItem || feedback === 'correct') return;
    recorder.answer(selected.toLowerCase() === (chosenItem.relation || chosenItem.name).toLowerCase(), inputMode);

    const elapsed = Date.now() - startTimeRef.current;
    const newAttempts = attempts + 1;
    setAttempts(newAttempts);

    const isMatch = selected.toLowerCase() === (chosenItem.relation || chosenItem.name).toLowerCase();

    if (isMatch) {
      setFeedback('correct');
      confetti({ particleCount: 40, spread: 60, origin: { y: 0.7 } });

      const loc = getActivityTranslations(profile.primaryLanguage);
      const praise = loc.photoRecall.praiseSpoken(chosenItem.relation || chosenItem.name);
      voiceService.speak(praise, profile.primaryLanguage, profile.voiceSpeed);

      // Record structured result for Module 4/5/6
      const signal = engagementCollector.calculateEngagementSignal(true, elapsed, newAttempts, hintsUsed);
      engagementCollector.recordResult({
        patient_id: profile.id,
        activity_id: `photo-${Date.now()}`,
        activity_type: 'photo_recall',
        context_used: `Familiar family faces (${observedItems.length} images)`,
        difficulty: currentDiff,
        question_number: 1,
        response: selected,
        correct: true,
        response_time: elapsed,
        attempts: newAttempts,
        hints_used: hintsUsed,
        completion: 'completed',
        engagement_signal: signal,
        timestamp: new Date().toISOString()
      });

      // Record to Module 5 centralized WorkflowService
      recordActivityResult({
        activity_id: `photo-${Date.now()}`,
        patient_id: profile.id,
        session_id: `day-${demoDay}-session`,
        activity_type: 'photo_recall',
        content_ids: observedItems.map(i => i.id),
        context_used: sessionContext ? sessionContext.context_value : `Observed ${observedItems.length} photos`,
        difficulty: currentDiff,
        question_number: 1,
        response: selected,
        correct: true,
        accuracy: newAttempts === 1 ? 100 : Math.max(50, 100 - (newAttempts - 1) * 25),
        response_time: elapsed,
        attempts: newAttempts,
        hints_used: hintsUsed,
        completion: 'completed',
        engagement_signal: signal,
        timestamp: new Date().toISOString()
      });

      // Also record to main SnehaContext metrics
      recordActivityMetric({
        activityType: 'photo_recall',
        activityTitle: `Photo Recall (${observedItems.length} photos observed)`,
        difficultyLevel: currentDiff,
        accuracy: newAttempts === 1 ? 100 : Math.max(50, 100 - (newAttempts - 1) * 25),
        completionStatus: 'completed',
        responseTimeMs: elapsed,
        attemptsCount: newAttempts,
        hesitationCount: hintsUsed,
        engagementScore: newAttempts === 1 ? 95 : 80,
        domain: 'visual_memory',
        notes: `Recalled ${chosenItem.relation} after observing ${observedItems.length} photos.`
      });

      setTimeout(() => {
        recorder.complete();
        setPhase('completed');
      }, 2200);
    } else {
      setFeedback('wrong');
      const loc = getActivityTranslations(profile.primaryLanguage);
      voiceService.speak(
        loc.photoRecall.tryAgainSpoken,
        profile.primaryLanguage,
        profile.voiceSpeed
      );
    }
  };

  const handleSkip = () => {
    recorder.skip();
    recorder.complete();
    setPhase('completed');
  };

  const handleRepeatQuestion = () => {
    if (!targetItem) return;
    const loc = getActivityTranslations(profile.primaryLanguage);
    const questionSpoken = loc.photoRecall.recallQuestionSpoken(options[0] || '', options[1] || '');
    voiceService.speak(questionSpoken, profile.primaryLanguage, profile.voiceSpeed);
  };

  const loc = getActivityTranslations(profile.primaryLanguage);

  // ───────────────────────────────────────────────
  // RENDER: COMPLETED SCREEN
  // ───────────────────────────────────────────────
  if (memberPool.length === 0) {
    return (
      <div className="max-w-xl mx-auto p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-3">
        <p className="text-base font-bold text-slate-800">There are no photos to look at yet.</p>
        <p className="text-sm text-slate-600">A caregiver can add family photos or confirmed photo memories in the Caregiver Portal.</p>
        <button onClick={onFinish} className="px-5 py-2.5 rounded-xl bg-slate-800 text-white text-sm font-bold cursor-pointer">Back</button>
      </div>
    );
  }

  if (phase === 'completed') {
    return (
      <div className="max-w-xl mx-auto p-8 rounded-3xl bg-white/95 backdrop-blur-xl border-3 border-emerald-400 shadow-2xl text-center space-y-6 animate-in zoom-in-95">
        <div className="w-20 h-20 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-lg">
          <Award className="w-10 h-10" />
        </div>
        <h2 className="text-3xl font-black text-slate-900">
          {profile.primaryLanguage === 'as' ? 'বৰ ধুনীয়া! আপোনাৰ স্মৃতি বৰ সতেজ!' :
           profile.primaryLanguage === 'hi' ? 'बहुत बढ़िया! सुंदर याददाश्त!' :
           profile.primaryLanguage === 'lus' ? 'A va tha em! Hriatna tha tak a ni!' :
           'Very Good! Wonderful Memory!'}
        </h2>
        <p className="text-base sm:text-lg text-slate-600 font-medium">
          {profile.primaryLanguage === 'as' ? 'আপুনি ছবিখন বৰ সুন্দৰকৈ মনত পেলালে।' :
           profile.primaryLanguage === 'hi' ? 'आपने तस्वीरों को बहुत अच्छे से याद रखा।' :
           profile.primaryLanguage === 'lus' ? 'Thlalak kha chiang takin i hre chhuak a ni.' :
           'You remembered the pictures so clearly. Taking time with family faces brings such warmth.'}
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
          <button
            onClick={startNewRound}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-base shadow-md transition active:scale-95"
          >
            <RotateCcw className="w-5 h-5" />
            <span>{profile.primaryLanguage === 'as' ? 'আকৌ খেলক' : profile.primaryLanguage === 'hi' ? 'फिर से खेलें' : profile.primaryLanguage === 'lus' ? 'Khel leh rawh' : 'Play Another Round'}</span>
          </button>
          <button
            onClick={onFinish}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-900 text-white font-extrabold text-base shadow-md transition active:scale-95"
          >
            <span>{profile.primaryLanguage === 'as' ? 'আজিৰ খেলসমূহ' : profile.primaryLanguage === 'hi' ? 'आज की गतिविधियां' : profile.primaryLanguage === 'lus' ? 'Intihhlimna' : "Today's Activities"}</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    );
  }

  // ───────────────────────────────────────────────
  // RENDER: OBSERVATION PHASE
  // ───────────────────────────────────────────────
  if (phase === 'observe') {
    return (
      <div className="max-w-3xl mx-auto p-6 sm:p-8 rounded-3xl bg-white/95 backdrop-blur-xl border-3 border-amber-300 shadow-2xl space-y-6">
        {/* Friendly Header */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-black">
              <Eye className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                {profile.primaryLanguage === 'as' ? 'আহক একেলগে মনত পেলাওঁ' :
                 profile.primaryLanguage === 'hi' ? 'आइए मिलकर याद करें' :
                 profile.primaryLanguage === 'lus' ? 'Hre chhuak dun ang aw' :
                 "Let's Remember Together"}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 font-medium">
                {loc.photoRecall.observingBadge} • {observedItems.length} {profile.primaryLanguage === 'as' ? 'খন ছবি' : profile.primaryLanguage === 'hi' ? 'तस्वीरें' : 'pictures'}
              </p>
            </div>
          </div>
          <button
            onClick={handleSkipObservation}
            className="px-4 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs sm:text-sm transition"
          >
            {loc.photoRecall.iRememberBtn} →
          </button>
        </div>

        {/* Observation Timer Bar */}
        <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden border border-slate-200">
          <div 
            className="bg-gradient-to-r from-amber-400 to-orange-500 h-full transition-all duration-100 ease-linear rounded-full"
            style={{ width: `${observationProgress}%` }}
          />
        </div>

        {/* Display Familiar Images */}
        <div className={`grid gap-5 ${observedItems.length === 2 ? 'grid-cols-1 sm:grid-cols-2' : observedItems.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
          {observedItems.map((item, idx) => (
            <div 
              key={item.id || idx}
              className="rounded-3xl overflow-hidden border-4 border-amber-400/80 shadow-xl bg-slate-50 flex flex-col items-center group transition transform hover:scale-102"
            >
              <div className="w-full h-48 sm:h-56 overflow-hidden bg-slate-200">
                <MediaImage
                  mediaId={item.mediaId}
                  url={item.photoUrl}
                  alt={item.name}
                  name={item.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500 text-4xl"
                />
              </div>
              <div className="p-3 text-center w-full bg-white border-t border-slate-100">
                <p className="text-lg font-black text-slate-900">
                  {item.relation || item.name}
                </p>
                <p className="text-xs text-slate-500 font-semibold">
                  "{item.name}"
                </p>
              </div>
            </div>
          ))}
        </div>

        <p className="text-center text-xs sm:text-sm text-slate-500 font-medium">
          💡 You have plenty of time. Notice the smiles and clothes!
        </p>
      </div>
    );
  }

  // ───────────────────────────────────────────────
  // RENDER: RECALL PHASE (IMAGES ARE HIDDEN)
  // ───────────────────────────────────────────────
  return (
    <div className="max-w-2xl mx-auto p-6 sm:p-8 rounded-3xl bg-white/95 backdrop-blur-xl border-3 border-amber-400 shadow-2xl space-y-6">
      {/* Friendly Question Header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div>
          <span className="text-xs font-black uppercase tracking-wider text-amber-900 bg-amber-100 px-3 py-1 rounded-full border border-amber-200">
            🎙️ Voice &amp; Touch Active
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
            Which picture did you see?
          </h2>
        </div>
        <button
          onClick={handleRepeatQuestion}
          className="p-2.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition"
          title="Repeat question"
        >
          <Volume2 className="w-6 h-6" />
        </button>
      </div>

      {/* Hidden Card Placeholder with warm encouragement */}
      <div className="p-6 rounded-3xl bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-amber-200 text-center space-y-2">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-200 text-amber-800 flex items-center justify-center font-black text-2xl shadow-inner">
          ?
        </div>
        <p className="text-base sm:text-lg font-bold text-amber-950">
          The pictures are resting now. Can you remember who was there?
        </p>
        <p className="text-xs text-slate-600 font-medium">
          Speak aloud or tap the big friendly button below.
        </p>
      </div>

      {/* Feedback Messages */}
      {feedback === 'correct' && (
        <div className="p-4 rounded-2xl bg-emerald-100 border-2 border-emerald-400 text-emerald-950 font-black text-lg flex items-center justify-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-6 h-6 text-emerald-600" />
          <span>Very Good! That is exactly who you saw!</span>
        </div>
      )}

      {feedback === 'wrong' && (
        <div className="p-3.5 rounded-2xl bg-amber-100 border-2 border-amber-300 text-amber-950 font-bold text-sm flex items-center justify-center gap-2 animate-in fade-in">
          <span>That's okay, let's try once more!</span>
        </div>
      )}

      {/* Gentle Hint */}
      {showHint && (
        <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 text-sm font-semibold animate-in fade-in">
          💡 <strong>Gentle Clue:</strong> Look for your beloved {targetItem?.relation}.
        </div>
      )}

      {/* Large Elderly Touch Fallback Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
        {options.map((opt, idx) => {
          const badgeIndex = idx + 1;
          return (
            <button
              key={idx}
              disabled={feedback === 'correct'}
              onClick={() => handleSelectOption(opt)}
              className="w-full min-h-[72px] p-5 rounded-3xl bg-white hover:bg-amber-50 active:bg-amber-100 border-3 border-slate-200 hover:border-amber-500 text-slate-900 font-black text-xl sm:text-2xl flex items-center justify-start gap-4 shadow-sm hover:shadow-md transition active:scale-95 text-left cursor-pointer"
            >
              <span className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center text-lg font-black border border-amber-300 flex-shrink-0">
                {badgeIndex}
              </span>
              <span className="flex-1 leading-tight">{opt}</span>
            </button>
          );
        })}
      </div>

      {/* Hint & Assist button */}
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

      {phase === 'recall' && feedback !== 'correct' && <ActivityControls key={roundRef.current} recorder={recorder} onSkip={handleSkip} />}

      {/* Spoken instructions footer */}
      <div className="text-center text-xs text-slate-500 font-medium">
        🎙️ Say: <strong className="text-slate-800">"Option 1"</strong>, <strong className="text-slate-800">"Option 2"</strong>, or simply say who you saw!
      </div>
    </div>
  );
};
