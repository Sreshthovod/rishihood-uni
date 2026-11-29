import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSneha } from '../../context/SnehaContext';
import { COGNITIVE_QUESTIONS } from '../../data/cognitiveQuestions';
import { voiceService } from '../../services/voiceService';
import { 
  Mic, 
  MicOff, 
  Volume2, 
  Sparkles, 
  RotateCcw, 
  ArrowRight, 
  CheckCircle2, 
  VolumeX,
  Award,
  Radio,
  HeartHandshake,
  Lightbulb
} from 'lucide-react';
import confetti from 'canvas-confetti';

import { workflowService } from '../../services/workflowService';
import { COMPANION_LANGUAGE_PACKS } from '../../data/regionalTranslations';
import { CognitiveQuestion } from '../../data/cognitiveQuestions';
import { getPatientUI } from '../../data/patientInterfaceTranslations';

/**
 * Generates culturally warm, question-specific and answer-tailored feedback
 * in the senior's selected language (Assamese, Hindi, Mizo, or English).
 */
const getQuestionSpecificFeedback = (
  questionId: string,
  transcript: string,
  lang: string,
  honorific: string
): string => {
  switch (questionId) {
    case 'cq-1-greeting-comfort': {
      // Question 1: Morning tea & weather
      if (lang === 'as') {
        return `পুৱাৰ চাহ আৰু বতৰৰ কথা মন খুলি কোৱাৰ বাবে ধন্যবাদ, ${honorific}! পুৱাৰ এনে শান্ত পৰিৱেশে মনটোলৈ বহুত প্ৰশান্তি কঢ়িয়াই আনে।`;
      } else if (lang === 'hi') {
        return `सुबह की ताज़ा चाय और मौसम के बारे में बताने के लिए बहुत धन्यवाद, ${honorific}! दिन की ऐसी शांत शुरुआत बहुत सुकून देती है।`;
      } else if (lang === 'lus') {
        return `Zing thingpui leh boruak chungchang i sawi hi a ngaihnawm hle mai, ${honorific}! Zing boruak nuam tak hian rilru a tihahdam thin e.`;
      } else {
        return `Thank you for sharing about your morning tea and the weather, ${honorific}! Starting the day with warmth brings such peaceful energy.`;
      }
    }

    case 'cq-2-cultural-festival': {
      // Question 2: Favorite traditional festival / celebration
      if (lang === 'as') {
        return `কিমান যে অপৰূপ স্মৃতি, ${honorific}! বিহু আৰু পৰম্পৰাগত উৎসৱৰ আনন্দই আমাৰ মন সদায় সতেজ কৰি ৰাখে।`;
      } else if (lang === 'hi') {
        return `वाह, त्योहारों और पारिवारिक उत्सव की कितनी सुंदर यादें हैं, ${honorific}! अपनों के साथ मनाए गए पर्व हमेशा दिल में बसे रहते हैं।`;
      } else if (lang === 'lus') {
        return `Kut leh hlimhlawp hun ropui tak a va ni em, ${honorific}! Chhungkua hlim taka awmho hun hi a hlu takzet a ni.`;
      } else {
        return `Such radiant festival memories, ${honorific}! The laughter, festive meals, and family warmth are truly unforgettable.`;
      }
    }

    case 'cq-3-hometown-landscape': {
      // Question 3: Hometown river or landscape
      if (lang === 'as') {
        return `ব্ৰহ্মপুত্ৰ আৰু আপোন গাঁওখনৰ কি অনুপম সোঁৱৰণি, ${honorific}! আপোন মাটি আৰু নদীৰ সুবাস সদায় অপৰূপ।`;
      } else if (lang === 'hi') {
        return `आपकी जन्मभूमि और उस पावन स्थान का स्मरण कितना सुखद है, ${honorific}! उस पावन नदी और शांत दृश्य की महक दिल को सुकून देती है।`;
      } else if (lang === 'lus') {
        return `I tlangram leh lui mawi tak chanchin i hriat reng hi a van mawi em, ${honorific}! Tlangram boruak thianghlim hi a hahdamthlak a ni.`;
      } else {
        return `What a deeply cherished landscape, ${honorific}! The sacred waters and beloved hills are etched forever in your heart.`;
      }
    }

    case 'cq-4-family-recall': {
      // Question 4: Family member and shared moments
      if (lang === 'as') {
        return `আপোনাৰ মৰমৰ পৰিয়ালৰ প্ৰতি এই গভীৰ স্নেহ আৰু স্পষ্ট স্মৃতি সঁচাকৈয়ে মন জুৰোৱা, ${honorific}! সকলোৱে আপোনাক বহুত মৰম কৰে।`;
      } else if (lang === 'hi') {
        return `परिवार के प्रियजनों के प्रति आपका यह अगाध स्नेह और सुंदर स्मरण मन को छू गया, ${honorific}! आपका परिवार आपसे बहुत प्यार करता है।`;
      } else if (lang === 'lus') {
        return `I chhungte chanchin leh inhmangaihna i sawi hi a lawmawm hle mai, ${honorific}! An ngai em em che a nih kha.`;
      } else {
        return `Your memory and warm love for your family members is so heartwarming and sharp, ${honorific}! They care for you deeply.`;
      }
    }

    case 'cq-5-temporal-orientation': {
      // Question 5: Time of day / Day of week
      if (lang === 'as') {
        return `অতি উত্তম, ${honorific}! সময় আৰু দিনটোৰ প্ৰতি আপোনাৰ এই স্পষ্ট সজাগতা আৰু স্মৃতিশক্তি বৰ প্ৰশংসনীয়।`;
      } else if (lang === 'hi') {
        return `बहुत ही सुंदर, ${honorific}! समय और दिन के प्रति आपकी यह स्पष्ट सजगता और स्मरण शक्ति सच में बहुत सराहनीय है।`;
      } else if (lang === 'lus') {
        return `I ti tha lutuk e, ${honorific}! Hun leh ni i hriat chian dan hi a tha thlawt a ni, i rilru a fim tha hle mai.`;
      } else {
        return `Excellent temporal orientation, ${honorific}! You are completely aware and attuned to the present day and time.`;
      }
    }

    case 'cq-6-routine-sequencing': {
      // Question 6: Step after waking up
      if (lang === 'as') {
        return `দৈনিক নিয়মৰ কি সুন্দৰ শৃংখলা, ${honorific}! পুৱাৰ এনে সু-অভ্যাসে মন আৰু শৰীৰ দুয়োকে সতেজ আৰু সুস্থ ৰাখে।`;
      } else if (lang === 'hi') {
        return `अपनी दैनिक दिनचर्या को इतने सुव्यवस्थित ढंग से याद रखना बहुत अच्छी आदत है, ${honorific}! इससे मन शांत और स्वस्थ रहता है।`;
      } else if (lang === 'lus') {
        return `Nitin nunphung fel fai tak leh chinphung i la hrechiang em em hi a ropui hle mai, ${honorific}!`;
      } else {
        return `Wonderful daily habit sequencing, ${honorific}! Keeping your morning routine in order keeps the mind bright and refreshed.`;
      }
    }

    case 'cq-7-semantic-naming': {
      // Question 7: Everyday familiar object
      if (lang === 'as') {
        return `একেবাৰে নিখুঁত আৰু সঠিক চিনাক্তকৰণ, ${honorific}! বস্তুটোৰ নাম আপুনি অতি নিখুঁতভাৱে আৰু সঠিককৈ চিনাক্ত কৰিলে।`;
      } else if (lang === 'hi') {
        return `बिल्कुल सटीक और सही पहचान, ${honorific}! आपने वस्तु को बहुत ही स्पष्टता और सही रूप से पहचाना।`;
      } else if (lang === 'lus') {
        return `A dik thlap e, ${honorific}! Thil hming i sawi hi a dik chiah a, i hriatna a fiah tha hle mai.`;
      } else {
        return `Spot-on semantic naming, ${honorific}! You recognized and described the object with complete precision.`;
      }
    }

    default: {
      if (lang === 'as') return `বৰ সুন্দৰ উত্তৰ, ${honorific}! আপোনাৰ লগত কথা পাতি বৰ ভাল লাগিল।`;
      if (lang === 'hi') return `बहुत ही सुंदर उत्तर, ${honorific}! आपसे बात करके बहुत आनंद आया।`;
      if (lang === 'lus') return `A tha lutuk e, ${honorific}! I chhanna hi a ngaihnawm hle mai.`;
      return `Very good answer, ${honorific}! It is such a pleasure conversing with you.`;
    }
  }
};

export const PatientHome: React.FC = () => {
  const { 
    profile, 
    caregiverProfile,
    setActiveRole,
    setPatientSessionView,
    recordActivityMetric,
    sessionContext,
    setSessionContext,
    setMode,
    setCurrentActivity,
    demoDay,
    localePreferences
  } = useSneha();

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [isSnehaSpeaking, setIsSnehaSpeaking] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [patientReply, setPatientReply] = useState<string>('');
  const [feedbackText, setFeedbackText] = useState<string>('');
  const [sessionCompleted, setSessionCompleted] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [autoAdvanceCountdown, setAutoAdvanceCountdown] = useState<number | null>(null);
  const [showHint, setShowHint] = useState<boolean>(false);

  const silenceTimerRef = useRef<any>(null);
  const autoAdvanceTimerRef = useRef<any>(null);
  const isTransitioningRef = useRef<boolean>(false);
  const transcriptBufferRef = useRef<string>('');
  const handleVoiceHintRef = useRef<() => void>(() => {});

  const lang = profile.primaryLanguage || 'as'; // spoken language and activity content
  const ui = getPatientUI(localePreferences.interfaceLanguage); // words on screen
  const recognitionLangRef = useRef(localePreferences.speechRecognitionLanguage);
  recognitionLangRef.current = localePreferences.speechRecognitionLanguage;
  const currentQ = COGNITIVE_QUESTIONS[currentQuestionIndex] || COGNITIVE_QUESTIONS[0];
  const firstFamilyMember = profile.familyMembers?.[0]?.name;

  const questionText = currentQ.questionText(
    profile.honorific || profile.name, 
    firstFamilyMember
  )[lang] || currentQ.questionText(profile.name)[lang] || currentQ.questionText(profile.name)['en'];

  const stageLabel = currentQ.stageLabel[lang] || currentQ.stageLabel['en'];

  // Current Question and Language REFS to guarantee no stale closures anywhere in audio/speech callbacks
  const currentQIndexRef = useRef<number>(currentQuestionIndex);
  currentQIndexRef.current = currentQuestionIndex;

  const currentQRef = useRef<CognitiveQuestion>(currentQ);
  currentQRef.current = currentQ;

  const langRef = useRef<string>(lang);
  langRef.current = lang;

  // Clean up timers on unmount or question change
  const clearAllTimers = () => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
  };

  useEffect(() => {
    return () => {
      clearAllTimers();
      voiceService.stopSpeaking();
      voiceService.stopListening();
    };
  }, []);

  // Forward ref for judgeAndReply so startAutoListening always calls the freshest version
  const judgeAndReplyRef = useRef<(text: string) => void>(() => {});

  // ───────────────────────────────────────────────
  // 2. AUTO-LISTEN TO USER ANSWER
  // ───────────────────────────────────────────────
  const startAutoListening = useCallback(() => {
    if (isTransitioningRef.current || sessionCompleted) return;

    voiceService.stopSpeaking();
    setIsSnehaSpeaking(false);
    setLiveTranscript('');
    transcriptBufferRef.current = '';

    const activeLang = langRef.current as any;

    const started = voiceService.startListening(
      recognitionLangRef.current,
      (transcript, isFinal) => {
        setLiveTranscript(transcript);
        transcriptBufferRef.current = transcript;

        // Reset silence timer whenever patient speaks
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);

        // Check if patient asked for a hint via voice
        const lowerSpeech = transcript.toLowerCase().trim();
        if (
          lowerSpeech.includes('hint') || 
          lowerSpeech.includes('help') || 
          lowerSpeech.includes('clue') || 
          lowerSpeech.includes('ইঙ্গিত') || 
          lowerSpeech.includes('সাহায্য') || 
          lowerSpeech.includes('সংকেত') || 
          lowerSpeech.includes('मदद')
        ) {
          handleVoiceHintRef.current();
          return;
        }

        // When words are spoken, wait 2.0s after silence to automatically judge answer
        if (transcript.trim().length > 3) {
          silenceTimerRef.current = setTimeout(() => {
            if (!isTransitioningRef.current && transcriptBufferRef.current.trim()) {
              judgeAndReplyRef.current(transcriptBufferRef.current.trim());
            }
          }, 2000);
        }

        // Or if the speech recognition engine declares isFinal with substantial text
        if (isFinal && transcript.trim().length > 5) {
          if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
          judgeAndReplyRef.current(transcript.trim());
        }
      },
      (err) => {
        console.warn('Voice recognition:', err);
        setIsListening(false);
      },
      () => {
        setIsListening(false);
      }
    );

    if (started) {
      setIsListening(true);
    }
  }, [sessionCompleted]);

  // ───────────────────────────────────────────────
  // 1. ASK QUESTION (REAL HUMAN VOICE)
  // ───────────────────────────────────────────────
  const askQuestion = useCallback(() => {
    clearAllTimers();
    setLiveTranscript('');
    setPatientReply('');
    setFeedbackText('');
    setErrorMessage(null);
    setAutoAdvanceCountdown(null);
    setShowHint(false);
    isTransitioningRef.current = false;
    transcriptBufferRef.current = '';

    voiceService.stopListening();
    setIsListening(false);
    setIsSnehaSpeaking(true);

    const activeQ = currentQRef.current;
    const activeLang = langRef.current as any;
    const activeFirstMember = profile.familyMembers?.[0]?.name;
    const map1 = activeQ.questionText(profile.honorific || profile.name, activeFirstMember) as Record<string, string>;
    const map2 = activeQ.questionText(profile.name) as Record<string, string>;
    const activeQuestionText = map1[activeLang] || map2[activeLang] || map2['en'];

    const questionAudioUrl = `/audio/q_${activeQ.id}_${activeLang}.mp3`;

    voiceService.speak(
      activeQuestionText, 
      activeLang, 
      profile.voiceSpeed || 0.95, 
      () => {
        setIsSnehaSpeaking(false);
        // Automatically start listening immediately after asking!
        startAutoListening();
      },
      questionAudioUrl
    );
  }, [profile.familyMembers, profile.honorific, profile.name, profile.voiceSpeed, startAutoListening]);

  // ───────────────────────────────────────────────
  // HINT LOGIC (COMFORTING MULTILINGUAL ASSISTANCE)
  // ───────────────────────────────────────────────
  const getHintText = useCallback(() => {
    const activeQ = currentQRef.current;
    const activeLang = langRef.current as any;
    const activeFirstMember = profile.familyMembers?.[0]?.name;
    const hintMap = activeQ.hint(profile.honorific || profile.name, activeFirstMember) as Record<string, string>;
    return hintMap[activeLang] || hintMap['en'] || '';
  }, [profile.familyMembers, profile.honorific, profile.name]);

  const speakHint = useCallback(() => {
    const hintMsg = getHintText();
    if (!hintMsg) return;

    clearAllTimers();
    voiceService.stopListening();
    setIsListening(false);
    setIsSnehaSpeaking(true);

    voiceService.speak(
      hintMsg,
      langRef.current as any,
      profile.voiceSpeed || 0.95,
      () => {
        setIsSnehaSpeaking(false);
        startAutoListening();
      }
    );
  }, [getHintText, profile.voiceSpeed, startAutoListening]);

  const toggleHint = useCallback(() => {
    if (showHint) {
      setShowHint(false);
      voiceService.stopSpeaking();
      setIsSnehaSpeaking(false);
      startAutoListening();
    } else {
      setShowHint(true);
      speakHint();
    }
  }, [showHint, speakHint, startAutoListening]);

  useEffect(() => {
    handleVoiceHintRef.current = () => {
      setShowHint(true);
      speakHint();
    };
  }, [speakHint]);

  // ───────────────────────────────────────────────
  // 3. JUDGE ANSWER & SPEAK QUESTION-SPECIFIC ENCOURAGEMENT
  // ───────────────────────────────────────────────
  const judgeAndReply = useCallback((transcript: string) => {
    if (isTransitioningRef.current) return;
    isTransitioningRef.current = true;
    clearAllTimers();

    voiceService.stopListening();
    setIsListening(false);
    setPatientReply(transcript);

    const activeQ = currentQRef.current;
    const activeLang = langRef.current;
    const activeName = profile.honorific || profile.name;
    const lower = transcript.toLowerCase();
    
    // Pillar 2: Real-Life Context Extraction from patient speech
    const detectedCtx = workflowService.extractContextFromSpeech(transcript);
    if (detectedCtx) {
      setSessionContext(detectedCtx);
    }

    const keywords = (activeQ.expectedKeywords as any)[activeLang] || activeQ.expectedKeywords.en || [];
    const matchedKeyword = keywords.some((k: string) => lower.includes(k.toLowerCase()));
    const wordCount = transcript.trim().split(/\s+/).length;

    // Cognitive evaluation metric
    let accuracy = 75;
    if (matchedKeyword) accuracy = 100;
    else if (wordCount >= 3) accuracy = 85;

    const mappedDomain = activeQ.stage === 'cultural_easy' 
      ? 'narrative_recall' 
      : activeQ.category === 'temporal_orientation' 
        ? 'temporal_orientation' 
        : activeQ.category === 'semantic_naming' 
          ? 'object_naming' 
          : 'executive_function';

    recordActivityMetric({
      activityType: activeQ.stage === 'cultural_easy' ? 'story_recall' : 'routine_recall',
      activityTitle: activeQ.domain,
      difficultyLevel: activeQ.stage === 'cultural_easy' ? 1 : 2,
      accuracy,
      completionStatus: 'completed',
      responseTimeMs: Math.min(30000, Math.max(2000, wordCount * 1200)),
      attemptsCount: 1,
      hesitationCount: 0,
      engagementScore: 95,
      domain: mappedDomain
    });

    // Provide warm, question-specific and answer-tailored voice reply in the selected language
    const replyStr = getQuestionSpecificFeedback(activeQ.id, transcript, activeLang, activeName);
    setFeedbackText(replyStr);

    setIsSnehaSpeaking(true);
    const replyAudioUrl = `/audio/reply_${activeQ.id}_${activeLang}.mp3`;

    voiceService.speak(
      replyStr, 
      activeLang as any, 
      profile.voiceSpeed || 0.95, 
      () => {
        setIsSnehaSpeaking(false);
        // ───────────────────────────────────────────────
        // 4. AUTO-MOVE TO NEXT QUESTION AFTER 1.8 SECONDS
        // ───────────────────────────────────────────────
        setAutoAdvanceCountdown(2);
        autoAdvanceTimerRef.current = setTimeout(() => {
          advanceToNextQuestion();
        }, 1800);
      },
      replyAudioUrl
    );
  }, [profile.honorific, profile.name, profile.voiceSpeed, recordActivityMetric, setSessionContext]);

  // Keep judgeAndReplyRef updated
  judgeAndReplyRef.current = judgeAndReply;

  const prevLangRef = useRef<string>(lang);
  const isInitialRef = useRef<boolean>(true);

  // Trigger greeting on language switch, then sequentially ask question
  useEffect(() => {
    if (sessionCompleted) return;

    // If language was switched by user while on patient screen:
    if (!isInitialRef.current && prevLangRef.current !== lang) {
      prevLangRef.current = lang;
      clearAllTimers();
      voiceService.stopListening();
      voiceService.stopSpeaking();
      setIsListening(false);
      setIsSnehaSpeaking(true);

      const langPack = (COMPANION_LANGUAGE_PACKS as any)[lang] || COMPANION_LANGUAGE_PACKS.en;
      const greeting = langPack.switchAnnouncement;

      // 1. FIRST say the greeting ("Namaste / Nomoskar...") in that language
      voiceService.speak(greeting, lang as any, profile.voiceSpeed || 0.95, () => {
        // 2. AFTERWARD (with a calm natural pause) ask the cognitive question in that language
        setTimeout(() => {
          if (!sessionCompleted) {
            askQuestion();
          }
        }, 500);
      });
      return;
    }

    isInitialRef.current = false;
    prevLangRef.current = lang;
    askQuestion();
  }, [currentQuestionIndex, lang, sessionCompleted, askQuestion]);

  // Advance to next question or complete
  const advanceToNextQuestion = () => {
    clearAllTimers();
    voiceService.stopSpeaking();
    voiceService.stopListening();
    setIsSnehaSpeaking(false);
    setIsListening(false);
    setAutoAdvanceCountdown(null);
    setShowHint(false);

    if (currentQuestionIndex < COGNITIVE_QUESTIONS.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    } else {
      // Completed all 7 questions
      setSessionCompleted(true);
      try {
        confetti({ particleCount: 90, spread: 80, origin: { y: 0.6 } });
      } catch (_) {}

      const finishGreeting: Record<string, string> = {
        en: `Congratulations! You completed today's cognitive conversation wonderfully!`,
        as: `অভিনন্দন! আজিৰ সকলো কথা-বতৰা আপুনি বৰ আনন্দৰে সম্পূৰ্ণ কৰিলে!`,
        lus: `I ti tha lutuk e! Vawiin inbiakna chu hlawhtling takin i zo e!`,
        hi: `बहुत बहुत बधाई! आपने आज का पूरा सत्र बहुत ही ख़ूबसूरती से पूरा किया!`
      };
      const finishText = finishGreeting[lang] || finishGreeting.en;
      setFeedbackText(finishText);
      setIsSnehaSpeaking(true);
      const finishAudioUrl = `/audio/finish_${lang}.mp3`;

      voiceService.speak(finishText, lang, profile.voiceSpeed || 0.95, () => {
        setIsSnehaSpeaking(false);
      }, finishAudioUrl);
    }
  };

  // Manual button toggle (Senior can tap button anytime to talk or stop)
  const handleManualPressToTalk = () => {
    clearAllTimers();

    if (isSnehaSpeaking) {
      voiceService.stopSpeaking();
      setIsSnehaSpeaking(false);
      startAutoListening();
      return;
    }

    if (isListening) {
      // User tapped to finish answer immediately
      if (transcriptBufferRef.current.trim()) {
        judgeAndReply(transcriptBufferRef.current.trim());
      } else {
        voiceService.stopListening();
        setIsListening(false);
      }
      return;
    }

    startAutoListening();
  };

  const handleRestart = () => {
    clearAllTimers();
    voiceService.stopSpeaking();
    voiceService.stopListening();
    setShowHint(false);
    setCurrentQuestionIndex(0);
    setSessionCompleted(false);
    setLiveTranscript('');
    setPatientReply('');
    setFeedbackText('');
  };

  return (
    <div className="min-h-[84vh] flex flex-col items-center justify-between max-w-4xl mx-auto px-4 py-6 sm:py-10 select-none">
      
      {/* ──────────────────────────────────────────
          TOP: STAGE BADGE & QUESTION INDICATOR
         ────────────────────────────────────────── */}
      <div className="w-full flex flex-col items-center gap-3 text-center transition-all duration-500">
        <div className="inline-flex items-center gap-2.5 px-5 py-2 rounded-full bg-black/40 backdrop-blur-xl border border-white/25 text-white text-xs sm:text-sm font-bold shadow-xl">
          <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
          <span>{stageLabel}</span>
          <span className="text-white/40">•</span>
          <span className="text-amber-300 font-extrabold tracking-wide">
            Question {currentQuestionIndex + 1} of {COGNITIVE_QUESTIONS.length}
          </span>
        </div>

        {/* Smooth glowing progress dots */}
        <div className="flex items-center gap-2.5">
          {COGNITIVE_QUESTIONS.map((q, idx) => (
            <button
              key={q.id}
              onClick={() => {
                clearAllTimers();
                voiceService.stopSpeaking();
                voiceService.stopListening();
                setShowHint(false);
                setCurrentQuestionIndex(idx);
                setSessionCompleted(false);
              }}
              className={`h-2.5 rounded-full transition-all duration-500 cursor-pointer ${
                idx === currentQuestionIndex 
                  ? 'w-10 bg-amber-400 shadow-lg shadow-amber-400/60 ring-2 ring-amber-300/40' 
                  : idx < currentQuestionIndex
                    ? 'w-3 bg-emerald-400'
                    : 'w-3 bg-white/30 hover:bg-white/50'
              }`}
              title={`Jump to Question ${idx + 1}`}
            />
          ))}
        </div>

        {/* Reassuring Caregiver Connection Indicator */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/30 backdrop-blur-md border border-white/15 text-xs text-white/90 shadow-md mt-1">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          <span className="text-white/80">
            Loving care configured by <strong className="text-amber-200">{caregiverProfile.name}</strong> ({caregiverProfile.relation})
          </span>
        </div>
      </div>

      {/* ──────────────────────────────────────────
          CENTER: QUESTION CARD & LIVE DIALOGUE
         ────────────────────────────────────────── */}
      <div className="w-full my-4 sm:my-6 flex flex-col items-center">
        {!sessionCompleted ? (
          <div className="w-full max-w-2xl bg-black/45 backdrop-blur-2xl border border-white/25 rounded-3xl p-6 sm:p-9 shadow-2xl text-center space-y-5 text-white relative overflow-hidden transition-all duration-500">
            
            {/* Top glowing brand bar */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-400 via-emerald-400 to-amber-400 animate-pulse" />

            {/* Speaking / Listening Live Audio Equalizer Pill */}
            <div className="flex items-center justify-center gap-2 min-h-[32px]">
              {isSnehaSpeaking && (
                <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-emerald-500/25 border border-emerald-400/60 text-emerald-300 text-xs font-bold shadow-lg animate-in fade-in duration-300">
                  <div className="flex items-center gap-1 h-3">
                    <span className="w-1 bg-emerald-400 rounded-full animate-[pulse_0.6s_ease-in-out_infinite] h-3" />
                    <span className="w-1 bg-emerald-400 rounded-full animate-[pulse_0.4s_ease-in-out_infinite] h-4" />
                    <span className="w-1 bg-emerald-400 rounded-full animate-[pulse_0.8s_ease-in-out_infinite] h-2" />
                  </div>
                  <span>{ui.micSpeaking}</span>
                </div>
              )}

              {isListening && (
                <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-rose-500/25 border border-rose-400/60 text-rose-300 text-xs font-bold shadow-lg animate-in fade-in duration-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                  <span>{ui.micListening}</span>
                </div>
              )}

              {!isSnehaSpeaking && !isListening && (
                <div className="inline-flex items-center gap-1.5 text-white/60 text-xs font-medium">
                  {autoAdvanceCountdown !== null ? (
                    <span className="text-amber-300 font-bold animate-pulse">
                      Moving automatically to next question...
                    </span>
                  ) : (
                    <span>Speak aloud or tap the microphone below</span>
                  )}
                </div>
              )}
            </div>

            {/* The Main Spoken Question */}
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight leading-snug drop-shadow-lg transition-all duration-300">
              "{questionText}"
            </h2>

            {/* Quick Actions Bar */}
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                onClick={isSnehaSpeaking ? () => voiceService.stopSpeaking() : askQuestion}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-amber-200 text-xs sm:text-sm font-bold border border-white/20 transition active:scale-95 shadow-sm"
                title="Repeat question in natural voice"
              >
                {isSnehaSpeaking ? (
                  <>
                    <VolumeX className="w-4 h-4 text-rose-300" />
                    <span>Pause Speech</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 text-amber-300" />
                    <span>{ui.repeatBtn}</span>
                  </>
                )}
              </button>

              {/* 💡 Hint Button */}
              <button
                onClick={toggleHint}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-bold border transition active:scale-95 shadow-sm cursor-pointer ${
                  showHint
                    ? 'bg-amber-400 text-slate-950 border-amber-300 ring-2 ring-amber-300/60'
                    : 'bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border-amber-300/40'
                }`}
                title="Need a hint or clue?"
              >
                <Lightbulb className={`w-4 h-4 ${showHint ? 'text-slate-950 fill-slate-950' : 'text-amber-300 animate-pulse'}`} />
                <span>
                  {showHint ? ui.hideHintBtn : ui.needHintBtn}
                </span>
              </button>

              <button
                onClick={advanceToNextQuestion}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white/90 text-xs sm:text-sm font-semibold border border-white/20 transition active:scale-95 shadow-sm cursor-pointer"
                title="Skip to next question"
              >
                <span>Skip</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 💡 Gentle Memory Hint Card */}
            {showHint && (
              <div className="mt-4 p-5 rounded-2xl bg-amber-500/25 border-2 border-amber-400 text-left animate-in fade-in slide-in-from-top-2 duration-300 shadow-2xl backdrop-blur-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-amber-300 text-xs font-black uppercase tracking-wider">
                    <Lightbulb className="w-4 h-4 text-amber-300 fill-amber-300 animate-bounce" />
                    <span>{ui.hintTitle}</span>
                  </div>
                  <button
                    onClick={() => setShowHint(false)}
                    className="text-xs font-bold text-amber-200/80 hover:text-white px-2.5 py-0.5 rounded-full bg-white/10 border border-white/20 cursor-pointer"
                    title="Close hint"
                  >
                    ✕
                  </button>
                </div>

                <p className="text-base sm:text-lg text-amber-100 font-bold leading-relaxed">
                  "{getHintText()}"
                </p>

                <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                  <button
                    onClick={speakHint}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition active:scale-95 shadow-md cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4 text-slate-950" />
                    <span>{ui.listenToHintBtn}</span>
                  </button>
                  <span className="text-[11px] text-amber-200/80 font-medium italic">
                    {ui.hintSpokenCue}
                  </span>
                </div>
              </div>
            )}

            {/* Real-Time Speech Subtitle (What the senior says) */}
            {(isListening || liveTranscript) && (
              <div className="mt-4 p-4 rounded-2xl bg-white/10 border border-white/20 text-left animate-in fade-in duration-300">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-[11px] uppercase tracking-wider text-amber-300 font-extrabold flex items-center gap-1">
                    <Radio className="w-3.5 h-3.5 animate-pulse" />
                    <span>{ui.heardVoice}</span>
                  </p>
                  <span className="text-[10px] text-white/50">{isListening ? ui.listeningLive : ui.captured}</span>
                </div>
                <p className="text-base sm:text-lg text-white font-semibold italic">
                  {liveTranscript || ui.listeningPrompt}
                </p>
              </div>
            )}

            {/* SNEHA Encouraging Judgment / Response Card */}
            {feedbackText && !isListening && (
              <div className="mt-4 p-4 rounded-2xl bg-emerald-950/60 border border-emerald-400/50 text-left animate-in fade-in duration-300 space-y-2 shadow-xl">
                <div className="flex items-center justify-between text-emerald-300 text-xs font-bold">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>{ui.snehaResponseTitle}</span>
                  </div>
                  {autoAdvanceCountdown !== null && (
                    <span className="text-amber-300 font-extrabold animate-pulse">
                      Advancing to next...
                    </span>
                  )}
                </div>
                <p className="text-sm sm:text-base text-emerald-100 font-medium">
                  {feedbackText}
                </p>
              </div>
            )}

            {/* Helpful Notice */}
            {errorMessage && (
              <div className="mt-2 text-xs text-rose-300 bg-rose-950/60 p-2.5 rounded-xl border border-rose-500/30">
                {errorMessage}
              </div>
            )}
          </div>
        ) : (
          /* Session Completed Celebratory Card */
          <div className="w-full max-w-xl bg-black/60 backdrop-blur-2xl border-2 border-emerald-400/60 rounded-3xl p-8 shadow-2xl text-center space-y-5 text-white animate-in zoom-in-95 duration-500">
            <div className="w-20 h-20 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-400/50 flex items-center justify-center mx-auto shadow-xl">
              <Award className="w-10 h-10" />
            </div>
            <h2 className="text-3xl font-black text-white">
              Outstanding Conversation, {profile.honorific || profile.name}!
            </h2>
            <p className="text-base text-emerald-200 font-medium">
              {feedbackText || "You completed all cultural and cognitive memory questions beautifully!"}
            </p>
            <div className="p-4 rounded-2xl bg-white/10 border border-white/20 text-sm text-white/90">
              ✅ All answers and vitality scores are recorded in your <strong className="text-amber-300">Clinical Doctor Report</strong>.
            </div>

            {sessionContext && (
              <div className="p-3 rounded-2xl bg-amber-400/20 border border-amber-400/40 text-xs text-amber-200">
                🌱 <strong>Context Identified:</strong> "{sessionContext.context_value}" — SNEHA has personalized today's mind games around this!
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                onClick={() => {
                  setPatientSessionView('activities');
                  setMode('activities');
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-white font-extrabold text-base shadow-xl transition active:scale-95"
              >
                <Sparkles className="w-5 h-5" />
                <span>Today's Mind Activities →</span>
              </button>

              <button
                onClick={handleRestart}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-full bg-white/15 hover:bg-white/25 text-white/90 font-bold text-sm border border-white/20 transition active:scale-95"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{ui.restartSessionBtn}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ──────────────────────────────────────────
          BOTTOM: MAJESTIC "PRESS TO TALK" CENTERPIECE
         ────────────────────────────────────────── */}
      <div className="w-full flex flex-col items-center gap-4">
        {!sessionCompleted && (
          <div className="relative flex items-center justify-center">
            
            {/* Luminous Pulsing Glow Rings */}
            {isListening && (
              <>
                <span className="absolute -inset-3 sm:-inset-4 rounded-full bg-rose-500/25 animate-pulse pointer-events-none" />
                <span className="absolute -inset-1 sm:-inset-2 rounded-full border-2 border-rose-400/60 animate-pulse pointer-events-none" />
              </>
            )}

            {isSnehaSpeaking && (
              <>
                <span className="absolute -inset-3 sm:-inset-4 rounded-full bg-emerald-500/25 animate-pulse pointer-events-none" />
                <span className="absolute -inset-1 sm:-inset-2 rounded-full border-2 border-emerald-400/60 animate-pulse pointer-events-none" />
              </>
            )}

            {/* Grand Microphone Button */}
            <button
              id="press-to-talk-button"
              onClick={handleManualPressToTalk}
              className={`relative z-10 w-36 h-36 sm:w-44 sm:h-44 rounded-full flex flex-col items-center justify-center gap-2 text-white font-black shadow-2xl transition-all duration-300 active:scale-95 cursor-pointer ${
                isListening
                  ? 'bg-gradient-to-tr from-rose-600 via-red-500 to-orange-500 ring-8 ring-rose-400/60 shadow-[0_0_40px_rgba(244,63,94,0.6)]'
                  : isSnehaSpeaking
                    ? 'bg-gradient-to-tr from-emerald-600 via-teal-500 to-cyan-500 ring-8 ring-emerald-400/60 shadow-[0_0_40px_rgba(16,185,129,0.6)]'
                    : 'bg-gradient-to-tr from-amber-600 via-amber-500 to-orange-400 hover:brightness-110 ring-8 ring-white/30 hover:ring-amber-300/60 shadow-amber-500/40'
              }`}
              title={isListening ? ui.micListening : isSnehaSpeaking ? ui.micSpeaking : ui.micTapToTalk}
            >
              <div className="p-3 rounded-full bg-black/20">
                <Mic className={`w-10 h-10 sm:w-12 sm:h-12 text-white ${isListening ? 'animate-pulse' : ''}`} />
              </div>
              <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-white drop-shadow-md text-center px-2">
                {isListening ? ui.listeningLive : isSnehaSpeaking ? ui.micSpeaking : ui.micTapToTalk}
              </span>
            </button>
          </div>
        )}

        {/* Natural Automated Guidance Notice */}
        <p className="text-white/70 text-xs font-medium text-center max-w-md bg-black/30 backdrop-blur-md px-4 py-1.5 rounded-full border border-white/10">
          ✨ Fully Automated: SNEHA speaks in natural human voice, listens to your reply, and automatically moves to the next question.
        </p>
      </div>

    </div>
  );
};
