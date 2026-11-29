import { snehaVoice, geminiVoiceAvailable } from '../../services/voice/speech';
import { blobToBase64, canRecord, recordAnswer } from '../../services/voice/listen';
import { afterAnswer, afterSilence, itemId as conversationItemId, QuestionState, startQuestion, Step } from '../../services/voice/conversation';
import { ConversationTurn } from '../../services/voice/types';
import { PHRASES } from '../../shared/voice/phrases';
import type { CheckedTurn } from '../../shared/voice/turn';
import { toQuestionLanguage } from '../../shared/questions/context';
import { conversationRepository } from '../../data/repo';
import { ApiClientError } from '../../services/cloud/apiClient';
import { getCloudApi } from '../../services/cloud/supabaseClient';
import { newId } from '../../utils/id';
import { useTodayQuestions } from '../../hooks/useTodayQuestions';
import { useSessionPhoto } from '../../hooks/useSessionPhoto';
import { matchSpokenName, whoFeedback } from '../../services/sessionPhotos';
import { MediaImage } from '../common/MediaImage';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSneha } from '../../context/SnehaContext';
import { useActivityRecorder } from '../../hooks/useActivityRecorder';
import { ACTIVITY_LIBRARY } from '../../domain/activityLibrary';
import { voiceService } from '../../services/voiceService';
import { nerService } from '../../services/nerService';
import { CULTURAL_STORIES, CulturalStory, getLocalizedStory } from '../../data/culturalStories';
import { PhotoRecall } from '../activities/PhotoRecall';
import { ObjectRecognition } from '../activities/ObjectRecognition';
import { PatternSequence } from '../activities/PatternSequence';
import { StoryRecall } from '../activities/StoryRecall';
import { RoutineRecall } from '../activities/RoutineRecall';
import { CognitiveActivityType } from '../../types/sneha';
import confetti from 'canvas-confetti';
import { 
  Heart, 
  ShieldCheck, 
  Sparkles, 
  Mic, 
  ArrowRight, 
  RotateCcw, 
  Award, 
  CheckCircle2, 
  Radio, 
  AlertCircle,
  Image as ImageIcon,
  MessageSquare,
  BookOpen,
  Volume2,
  Pause,
  Camera,
  Search,
  ListOrdered,
  Clock,
  X,
  Lightbulb,
  Globe
} from 'lucide-react';
import { getPatientUI } from '../../data/patientInterfaceTranslations';
import { LOCALE_PACKS } from '../../locale/registry';
import { SupportedLanguage } from '../../types/sneha';

interface RecallImageItem {
  id: string;
  imageUrl: string;
  title: Record<string, string>;
  prompt: Record<string, string>;
  expectedKeywords: string[];
}

const RECALL_IMAGES: RecallImageItem[] = [
  {
    id: 'img-tea-cup',
    imageUrl: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=800&q=80',
    title: {
      en: 'Traditional Morning Chai Cup & Kettle',
      as: 'পুৱাৰ গৰম চাহৰ কাপ আৰু কেটলী',
      hi: 'सुबह की ताज़ा चाय की प्याली और केतली',
      lus: 'Zing thingpui no leh kettle'
    },
    prompt: {
      en: 'Look closely at this warm picture! What familiar morning item is this, and how do you like to enjoy your tea?',
      as: 'এই ছবিখনলৈ ভালদৰে চাওকচোন! এই চিনাকি পুৱাৰ বস্তুটো কি হয়, আৰু আপুনি পুৱাৰ চাহ কেনেকৈ খাবলৈ ভাল পায়?',
      hi: 'इस चित्र को ध्यान से देखिए! यह सुबह की कौन सी जानी-पहचानी वस्तु है, और आप अपनी चाय कैसे पीना पसंद करते हैं?',
      lus: 'He thlalak hi en teh le! He zing thil hriat lar tak hi engnge a nih?'
    },
    expectedKeywords: ['tea', 'chai', 'cup', 'kettle', 'morning', 'chah', 'garam', 'hot', 'milk', 'ginger']
  },
  {
    id: 'img-festive-drum',
    imageUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=800&q=80',
    title: {
      en: 'Traditional Festive Music & Dholak',
      as: 'উৎসৱৰ পৰম্পৰাগত ঢোল আৰু বাদ্যযন্ত্ৰ',
      hi: 'पारंपरिक उत्सव का ढोलक और वाद्ययंत्र',
      lus: 'Kut tumkhau leh rimawi'
    },
    prompt: {
      en: 'Look at this festive musical instrument! Can you identify this traditional drum played during festivals?',
      as: 'এই সুন্দৰ বাদ্যযন্ত্ৰটোলৈ চাওকচোন! বিহু বা উৎসৱত বজোৱা এই পৰম্পৰাগত ঢোলটোক চিনি পাইছেনে?',
      hi: 'इस सुंदर वाद्य यंत्र को देखिए! क्या आप त्योहारों में बजने वाले इस पारंपरिक ढोलक को पहचान पा रहे हैं?',
      lus: 'He rimawi tum chi hi engnge a nih i hria em?'
    },
    expectedKeywords: ['drum', 'dhol', 'dholak', 'music', 'bihu', 'festival', 'dance', 'song', 'utsav']
  },
  {
    id: 'img-river-boat',
    imageUrl: 'https://images.unsplash.com/photo-1544644181-1484b3fdfc62?auto=format&fit=crop&w=800&q=80',
    title: {
      en: 'Serene Hometown River & Wooden Boat',
      as: 'শান্ত নদীৰ ঘাট আৰু পৰম্পৰাগত নাও',
      hi: 'शांत पावन नदी और पारंपरिक नाव',
      lus: 'Lui kam leh lawng mawi tak'
    },
    prompt: {
      en: 'Look at this tranquil waterscape! Does this peaceful wooden boat on the river remind you of your hometown waters?',
      as: 'নদীৰ এই শান্ত ছবিখনলৈ চাওকচোন! নদীৰ পাৰৰ এই সুন্দৰ নাৱখনে আপোন গাঁও বা নদীৰ ঘাটলৈ মনত পেলাইছেনে?',
      hi: 'इस शांत नदी के दृश्य को देखिए! क्या यह पावन नदी और नाव आपको अपनी जन्मभूमि की याद दिलाती है?',
      lus: 'He lui mawi tak leh lawng hian i tlangram a hriatchhuahtir che em?'
    },
    expectedKeywords: ['river', 'boat', 'water', 'ganga', 'brahmaputra', 'nao', 'nadi', 'ghat', 'sunset']
  }
];

type SessionStage = 'stage1_chat' | 'stage2_image' | 'stage3_story' | 'stage_completed';

/**
 * Generates an empathetic, customized voice reply directly addressing what the user said
 */
const generateVoiceResponse = (
  stage: SessionStage,
  qIndex: number,
  transcript: string,
  honorific: string,
  lang: string
): string => {
  const clean = transcript.trim().toLowerCase();

  if (stage === 'stage1_chat') {
    if (qIndex === 0) {
      // Question 1: Morning tea & weather
      if (clean.includes('tea') || clean.includes('chai') || clean.includes('chah') || clean.includes('cup') || clean.includes('milk') || clean.includes('ginger') || clean.includes('garam') || clean.includes('hot') || clean.includes('চাহ') || clean.includes('चाय') || clean.includes('thingpui')) {
        if (lang === 'as') {
          return `আপুনি "${transcript}" বুলি কোৱা শুনিলোঁ, ${honorific}! পুৱাৰ গৰম চাহ কাপে শৰীৰ আৰু মন সদায় জুৰ পেলায়। বৰ ভাল লাগিল!`;
        } else if (lang === 'hi') {
          return `मैंने सुना आपने कहा: "${transcript}", ${honorific}! सुबह की ताज़ा चाय दिन को सुखद ताजगी से भर देती है। बहुत सुंदर!`;
        } else if (lang === 'lus') {
          return `"${transcript}" i sawi ka hria e, ${honorific}! Zing thingpui hian boruak nuam tak a siam thin e.`;
        } else {
          return `I heard you say: "${transcript}", ${honorific}! A warm, comforting cup of tea sets such a peaceful tone for the day. Wonderful!`;
        }
      }

      if (clean.includes('sun') || clean.includes('rain') || clean.includes('cold') || clean.includes('warm') || clean.includes('nice') || clean.includes('good') || clean.includes('weather') || clean.includes('বতাহ') || clean.includes('ৰ’দ') || clean.includes('मौसम') || clean.includes('धूप') || clean.includes('ठंड')) {
        if (lang === 'as') {
          return `আপুনি বতৰৰ বিষয়ে ক'লে: "${transcript}", ${honorific}! পুৱাৰ এনে মধুৰ পৰিৱেশে মনটোলৈ বহুত প্ৰশান্তি কঢ়িয়াই আনে।`;
        } else if (lang === 'hi') {
          return `आपने मौसम के बारे में बताया: "${transcript}", ${honorific}! आज का ऐसा सुखद मौसम सच में मन को आनंदित कर देता है।`;
        } else {
          return `You noted about the weather: "${transcript}", ${honorific}! Such refreshing weather brings calm energy to start the day.`;
        }
      }

      // Default tailored to Q1
      if (lang === 'as') {
        return `আপোনাৰ কথা স্পষ্টকৈ শুনিলোঁ: "${transcript}", ${honorific}! পুৱাৰ এনে শুৱনি কথা শুনি মন জুৰ পৰি গ'ল।`;
      } else if (lang === 'hi') {
        return `आपकी बात मैंने स्पष्ट सुनी: "${transcript}", ${honorific}! आपसे बातचीत करके बहुत प्रसन्नता हुई।`;
      } else {
        return `I heard you clearly say: "${transcript}", ${honorific}! Thank you for sharing so warmly with me.`;
      }
    }

    if (qIndex === 1) {
      // Question 2: Traditional festival & celebration
      if (clean.includes('bihu') || clean.includes('diwali') || clean.includes('holi') || clean.includes('puja') || clean.includes('kut') || clean.includes('chapchar') || clean.includes('christmas') || clean.includes('family') || clean.includes('dance') || clean.includes('sweet') || clean.includes('বিহু') || clean.includes('উৎসৱ') || clean.includes('त्योहार')) {
        if (lang === 'as') {
          return `আপুনি ক'লে: "${transcript}", ${honorific}! উৎসৱৰ পিঠা-পনা, নাচ-গান আৰু পৰিয়ালৰ হাঁহি-ধেমালিৰ আনন্দ সদায় মনত সতেজ হৈ থাকে।`;
        } else if (lang === 'hi') {
          return `आपने बताया: "${transcript}", ${honorific}! अपनों के साथ मनाए जाने वाले पारंपरिक त्योहारों की मिठास हमेशा दिल को छू जाती है।`;
        } else {
          return `You mentioned: "${transcript}", ${honorific}! Celebrating traditional festivals with loved ones brings such radiant, unforgettable joy.`;
        }
      }

      if (lang === 'as') {
        return `আপোনাৰ উৎসৱৰ স্মৃতি শুনিলোঁ: "${transcript}", ${honorific}! কিমান যে অপৰূপ স্মৃতি, মন সতেজ হৈ পৰিল।`;
      } else if (lang === 'hi') {
        return `आपकी याद मैंने सुनी: "${transcript}", ${honorific}! त्योहारों की ऐसी सुंदर यादें दिल को खुश कर देती हैं।`;
      } else if (lang === 'lus') {
        return `"${transcript}" i sawi ka hria e, ${honorific}! Kut leh chhungkaw hlimhlawp hun chu a hlu takzet a ni.`;
      } else {
        return `I heard your celebration memory: "${transcript}", ${honorific}! Such beautiful memories warm the heart.`;
      }
    }

    if (qIndex === 2) {
      // Question 3: Hometown river / scenic landscape
      if (clean.includes('river') || clean.includes('nadi') || clean.includes('ganga') || clean.includes('brahmaputra') || clean.includes('boat') || clean.includes('ghat') || clean.includes('village') || clean.includes('hills') || clean.includes('ব্ৰহ্মপুত্ৰ') || clean.includes('নদী') || clean.includes('गंगा') || clean.includes('घाट')) {
        if (lang === 'as') {
          return `আপুনি নদী আৰু আপোন মাটিৰ কথা ক'লে: "${transcript}", ${honorific}! ব্ৰহ্মপুত্ৰৰ শান্ত পাৰ আৰু আপোন গাঁৱৰ স্মৃতি সদায় অমৰ।`;
        } else if (lang === 'hi') {
          return `आपने पावन नदी और अपनी जन्मभूमि के बारे में कहा: "${transcript}", ${honorific}! पवित्र नदी के शांत किनारे हमेशा मन में बसे रहते हैं।`;
        } else if (lang === 'lus') {
          return `"${transcript}" i sawi ka hria e, ${honorific}! Tlang ram leh lui thianghlim chanchin chu a mawi hle mai.`;
        } else {
          return `You shared about the sacred river and hometown: "${transcript}", ${honorific}! Those serene waters are etched forever in your soul.`;
        }
      }

      if (lang === 'as') {
        return `আপোনাৰ শুৱনি স্মৃতি শুনিলোঁ: "${transcript}", ${honorific}! আপোন ঠাইৰ সুবাসে মন সদায় জুৰ পেলায়।`;
      } else if (lang === 'hi') {
        return `आपकी बात मैंने सुनी: "${transcript}", ${honorific}! जन्मभूमि से जुड़ी यादें जीवन की सबसे अनमोल धरोहर हैं।`;
      } else if (lang === 'lus') {
        return `I tlangram leh lui chanchin i hriat reng hi a van mawi em, ${honorific}!`;
      } else {
        return `I heard your cherished landscape memory: "${transcript}", ${honorific}! Such a peaceful reflection.`;
      }
    }
  }

  if (stage === 'stage2_image') {
    if (lang === 'as') {
      return `একেবাৰে নিখুঁত! আপুনি ছবিখনত "${transcript}" সঠিকভাৱে চিনি পালে, ${honorific}! আপোনাৰ স্মৃতিশক্তি অতি প্ৰশংসনীয়।`;
    } else if (lang === 'hi') {
      return `बिल्कुल सही! आपने चित्र में "${transcript}" बहुत सटीक पहचाना, ${honorific}! आपकी स्मरण शक्ति सच में अद्भुत है।`;
    } else if (lang === 'lus') {
      return `A dik thlap e! Thlalak-ah "${transcript}" i hria hi a ropui hle mai, ${honorific}!`;
    } else {
      return `Outstanding visual recognition! You identified "${transcript}" so clearly and quickly, ${honorific}!`;
    }
  }

  return `Thank you, ${honorific}! I heard you say: "${transcript}".`;
};

export const PatientInterfaceContainer: React.FC = () => {
  const {
    profile,
    updateProfile,
    setLanguage,
    caregiverProfile,
    setIsMemoryRecallFocus,
    exitPatientSession,
    recordActivityMetric,
    localePreferences,
    updateLocalePreferences,
    speechUnavailableLanguage,
    todayPlan,
    memoryBank,
    addMemoryRecord,
    activityDifficulty
  } = useSneha();

  // ──────────────────────────────────────────
  // 3-STAGE SESSION PROGRESSION (NO TIME LIMIT)
  // ──────────────────────────────────────────
  const [sessionStage, setSessionStage] = useState<SessionStage>('stage1_chat');
  const [chatQuestionIndex, setChatQuestionIndex] = useState<number>(0);
  const [currentImageIndex, setCurrentImageIndex] = useState<number>(0);
  const [showExitConfirm, setShowExitConfirm] = useState<boolean>(false);
  const [showChatHint, setShowChatHint] = useState<boolean>(false);

  // Top Dashboard Activities Modal State
  const [showActivitiesModal, setShowActivitiesModal] = useState<boolean>(false);
  const [activeCognitiveActivity, setActiveCognitiveActivity] = useState<CognitiveActivityType | null>(null);

  // Story & Reflection State (Stage 3)
  const [isReadingStoryAloud, setIsReadingStoryAloud] = useState<boolean>(false);
  const [storyAnswerFeedback, setStoryAnswerFeedback] = useState<string | null>(null);

  // Voice Companion Speech & Recognition State
  const [isSnehaSpeaking, setIsSnehaSpeaking] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [feedbackText, setFeedbackText] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const silenceTimerRef = useRef<any>(null);
  const autoAdvanceTimerRef = useRef<any>(null);
  const hasSpokenInitialRef = useRef<boolean>(false);

  const lang = profile.primaryLanguage || 'as'; // spoken language and activity content
  const uiLang = localePreferences.interfaceLanguage; // words on screen
  const ui = getPatientUI(uiLang);
  const recognitionLangRef = useRef(localePreferences.speechRecognitionLanguage);
  recognitionLangRef.current = localePreferences.speechRecognitionLanguage;
  const honorific = profile.honorific || profile.name;

  // The patient's quick switch ("talk to me in …") changes all three language settings together.
  const handleSelectLanguage = (newLang: SupportedLanguage) => {
    updateLocalePreferences({ interfaceLanguage: newLang, speechRecognitionLanguage: newLang });
    setLanguage(newLang);
    updateProfile({ primaryLanguage: newLang });
    snehaVoice.stop();
    voiceService.stopListening();
    setIsListening(false);
    setIsSnehaSpeaking(false);
    setLiveTranscript('');
    setFeedbackText('');
  };

  // Stage 1 questions: the warm opener, then today's personal questions (hooks/useTodayQuestions.ts),
  // chosen from the caregiver's entries, approved AI suggestions and recent results.
  const chatQuestions = useTodayQuestions(chatQuestionIndex > 0);
  const activeChat = chatQuestions[chatQuestionIndex] || chatQuestions[0];
  const lastChatIndex = chatQuestions.length - 1;
  const chatQuestionText = activeChat.text;

  // Stage 2: one of the caregiver's photos with a natural question about that moment
  // (hooks/useSessionPhoto.ts). A person the patient got wrong before is asked about gently first
  // ("Who is with you in this picture?", recorded as Photo Recall). The built-in pictures are used
  // only when there are no usable photos.
  const currentImage = RECALL_IMAGES[currentImageIndex] || RECALL_IMAGES[0];
  const { picture, count: pictureCount, next: nextPicture } = useSessionPhoto();
  const photoRecorder = useActivityRecorder('photo_recall');
  const [whoDoneFor, setWhoDoneFor] = useState<string | null>(null);
  const [showPhotoHint, setShowPhotoHint] = useState(false);
  const askingWho = Boolean(picture?.who) && whoDoneFor !== picture?.photo.id;
  const askingWhoRef = useRef(askingWho);
  askingWhoRef.current = askingWho;
  const stage2Key = picture ? `${picture.photo.id}:${askingWho ? 'who' : 'event'}` : currentImage.id;
  const imagePromptText = picture
    ? (askingWho ? picture.who!.ask : picture.question.text)
    : currentImage.prompt[lang] || currentImage.prompt['en'];
  const imageTitle = picture ? picture.photo.title : currentImage.title[lang] || currentImage.title['en'];
  const photoHintText = picture ? (askingWho ? picture.who!.hint : picture.question.hint) : '';

  // Cultural Story for Stage 3 (Fully Localized to Chosen Language)
  const rawStory: CulturalStory = (
    lang === 'as' 
      ? CULTURAL_STORIES.find(s => s.id === 'story-ne-bihu') 
      : lang === 'lus'
      ? CULTURAL_STORIES.find(s => s.id === 'story-ne-mizo')
      : lang === 'hi'
      ? CULTURAL_STORIES.find(s => s.id === 'story-1')
      : CULTURAL_STORIES[0]
  ) || CULTURAL_STORIES[0];
  const selectedStory: CulturalStory = getLocalizedStory(rawStory, lang);

  // Records the guided session: open answers are "unscorable", never right or wrong.
  const recorder = useActivityRecorder('conversation');
  const CONTENT_VERSION = ACTIVITY_LIBRARY.conversation.contentVersion;
  useEffect(() => {
    if (sessionStage === 'stage1_chat') {
      recorder.present(`chat-${chatQuestionIndex}`, activeChat.id, 1, CONTENT_VERSION);
    } else if (sessionStage === 'stage2_image') {
      if (picture && askingWho) photoRecorder.present(`who-${picture.photo.id}`, picture.photo.id, activityDifficulty.photo_recall || 1, ACTIVITY_LIBRARY.photo_recall.contentVersion);
      else if (picture) recorder.present(`image-${picture.question.id}`, picture.question.id, 1, CONTENT_VERSION);
      else recorder.present(`image-${currentImage.id}`, currentImage.id, 1, CONTENT_VERSION);
    } else if (sessionStage === 'stage3_story') {
      recorder.present(`story-${selectedStory.id}`, `${selectedStory.id}#0`, 1, CONTENT_VERSION);
    }
  }, [sessionStage, chatQuestionIndex, stage2Key, selectedStory.id]);

  // Cleanup on unmount
  useEffect(() => {
    setIsMemoryRecallFocus(false);
    return () => {
      setIsMemoryRecallFocus(false);
      snehaVoice.stop();
      voiceService.stopListening();
      if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
    };
  }, [setIsMemoryRecallFocus]);

  // ──────────────────────────────────────────
  // COMPLETE SESSION
  // ──────────────────────────────────────────
  const handleSessionComplete = useCallback(() => {
    setSessionStage('stage_completed');
    setIsMemoryRecallFocus(false);
    voiceService.stopListening();
    snehaVoice.stop();
    setIsListening(false);
    setIsSnehaSpeaking(false);
    setIsReadingStoryAloud(false);

    try {
      confetti({
        particleCount: 110,
        spread: 80,
        origin: { y: 0.6 }
      });
    } catch (_) {}

    const closingSpeech = lang === 'as'
      ? `অসংখ্য ধন্যবাদ ${honorific}! আজিৰ তিনিওটা ভাগ অতি নিখুঁতভাৱে সম্পূৰ্ণ হ'ল। আপোনাক সুস্থ আৰু আনন্দিত দেখি বৰ ভাল লাগিল।`
      : lang === 'hi'
      ? `बहुत-बहुत धन्यवाद ${honorific}! आज के तीनों चरण बहुत ही सुंदर रहे। आपका दिन सुखद और मंगलमय रहे।`
      : `Thank you so much, ${honorific}! All three parts were wonderfully completed. Wishing you joy and peace!`;

    setIsSnehaSpeaking(true);
    snehaVoice.speak(closingSpeech, lang, profile.voiceSpeed, () => {
      setIsSnehaSpeaking(false);
    });

    recorder.complete();
  }, [honorific, lang, profile.voiceSpeed, recordActivityMetric, setIsMemoryRecallFocus]);

  // ──────────────────────────────────────────
  // SPOKEN ANNOUNCEMENTS FOR STAGES
  // ──────────────────────────────────────────
  const speakCurrentStagePrompt = useCallback(() => {
    voiceService.stopListening();
    setIsListening(false);
    setIsSnehaSpeaking(true);
    setLiveTranscript('');
    setFeedbackText('');
    setErrorMessage(null);

    let textToSpeak = '';
    if (sessionStage === 'stage1_chat') {
      textToSpeak = chatQuestionText;
    } else if (sessionStage === 'stage2_image') {
      textToSpeak = imagePromptText;
    } else if (sessionStage === 'stage3_story') {
      textToSpeak = `${selectedStory.title}. ${selectedStory.narrative.substring(0, 180)}...`;
    }

    if (!textToSpeak) return;

    snehaVoice.speak(textToSpeak, lang, profile.voiceSpeed, () => {
      setIsSnehaSpeaking(false);
      if (sessionStage !== 'stage3_story') {
        startListening();
      }
    });
  }, [sessionStage, chatQuestionText, imagePromptText, lang, profile.voiceSpeed, selectedStory]);

  // Initial speech trigger on launch
  useEffect(() => {
    if (!hasSpokenInitialRef.current && sessionStage === 'stage1_chat') {
      hasSpokenInitialRef.current = true;
      const initialDelay = setTimeout(() => {
        speakCurrentStagePrompt();
      }, 700);
      return () => clearTimeout(initialDelay);
    }
  }, [sessionStage, speakCurrentStagePrompt]);

  // ──────────────────────────────────────────
  // HINT LOGIC FOR CHAT QUESTIONS
  // ──────────────────────────────────────────
  const getChatHintText = useCallback(() => activeChat.hint, [activeChat]);

  const speakChatHint = useCallback(() => {
    const hintMsg = getChatHintText();
    if (!hintMsg) return;

    voiceService.stopListening();
    setIsListening(false);
    setIsSnehaSpeaking(true);

    snehaVoice.speak(hintMsg, lang, profile.voiceSpeed, () => {
      setIsSnehaSpeaking(false);
      startListening();
    });
  }, [getChatHintText, lang, profile.voiceSpeed]);

  const toggleChatHint = useCallback(() => {
    if (showChatHint) {
      setShowChatHint(false);
      snehaVoice.stop();
      setIsSnehaSpeaking(false);
      startListening();
    } else {
      setShowChatHint(true);
      recorder.hint(); // a clue was given for this question
      speakChatHint();
    }
  }, [showChatHint, speakChatHint, recorder]);

  // ──────────────────────────────────────────
  // STAGE PROGRESSION
  // ──────────────────────────────────────────
  const advanceChatQuestion = useCallback(() => {
    snehaVoice.stop();
    voiceService.stopListening();
    setIsListening(false);
    setIsSnehaSpeaking(false);
    setShowChatHint(false);
    setLiveTranscript('');
    setFeedbackText('');

    if (chatQuestionIndex < lastChatIndex) {
      const nextQ = chatQuestionIndex + 1;
      setChatQuestionIndex(nextQ);
      setTimeout(() => {
        const nextPrompt = chatQuestions[nextQ].text;
        setIsSnehaSpeaking(true);
        snehaVoice.speak(nextPrompt, lang, profile.voiceSpeed, () => {
          setIsSnehaSpeaking(false);
          startListening();
        });
      }, 350);
    } else {
      switchToStage2();
    }
  }, [chatQuestionIndex, lastChatIndex, chatQuestions, lang, profile.voiceSpeed]);

  const switchToStage2 = useCallback(() => {
    snehaVoice.stop();
    voiceService.stopListening();
    setIsListening(false);
    setIsSnehaSpeaking(false);
    setLiveTranscript('');
    setFeedbackText('');
    setSessionStage('stage2_image');
    setIsMemoryRecallFocus(true); // Switch off background video

    setTimeout(() => {
      const p2Text = imagePromptText;
      setIsSnehaSpeaking(true);
      snehaVoice.speak(p2Text, lang, profile.voiceSpeed, () => {
        setIsSnehaSpeaking(false);
        startListening();
      });
    }, 450);
  }, [imagePromptText, lang, profile.voiceSpeed, setIsMemoryRecallFocus]);

  const switchToStage3 = useCallback(() => {
    snehaVoice.stop();
    voiceService.stopListening();
    setIsListening(false);
    setIsSnehaSpeaking(false);
    setLiveTranscript('');
    setFeedbackText('');
    setSessionStage('stage3_story');
    setIsMemoryRecallFocus(true); // Keep video off for story

    setTimeout(() => {
      const introMsg = lang === 'as'
        ? `এতিয়া আহক এটি শুৱনি পৰম্পৰাগত সাধু শুনোঁ: ${selectedStory.title}।`
        : lang === 'hi'
        ? `आइए अब एक सुंदर और सुखद कहानी सुनते हैं: ${selectedStory.title}।`
        : lang === 'lus'
        ? `Tunah chuan thawnthu ngaihnawm tak i ngaithla ang u: ${selectedStory.title}.`
        : `Let us now enjoy a soothing cultural story: ${selectedStory.title}.`;
      setIsSnehaSpeaking(true);
      snehaVoice.speak(introMsg, lang, profile.voiceSpeed, () => {
        setIsSnehaSpeaking(false);
      });
    }, 450);
  }, [lang, profile.voiceSpeed, selectedStory.title, setIsMemoryRecallFocus]);

  // ──────────────────────────────────────────
  // DYNAMIC VOICE RECOGNITION & RESPONSE
  // ──────────────────────────────────────────
  const handleProcessAnswer = useCallback((transcript: string, inputMode: 'voice' | 'tap' = 'voice') => {
    if (!transcript.trim()) return;
    // One answer is processed once (a late final result after the silence timer used to process it twice)
    if (silenceTimerRef.current) { clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null; }
    if (sessionStage === 'stage2_image' && picture?.who && askingWhoRef.current) {
      answerWho(transcript, inputMode);
      return;
    }
    if (answeredItemRef.current === `${sessionStage}:${chatQuestionIndex}:${stage2Key}`) return;
    answeredItemRef.current = `${sessionStage}:${chatQuestionIndex}:${stage2Key}`;
    listenAbortRef.current?.abort(); // a tap during Gemini listening ends that recording
    recorder.respond('unscorable', { inputMode });
    logTurn('patient', transcript.trim(), inputMode === 'tap' ? 'tap' : 'browser', null);

    // Patient responded — cancel auto-advance timer
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }

    nerService.extractEntities(transcript);

    // Generate tailored response based on exact voice transcript
    // Built-in questions keep their tailored replies; personal questions bring their own.
    const response = sessionStage === 'stage1_chat' && activeChat.builtinIndex === null
      ? activeChat.reply
      : sessionStage === 'stage2_image' && picture
      ? picture.question.reply
      : generateVoiceResponse(sessionStage, sessionStage === 'stage1_chat' ? activeChat.builtinIndex ?? 0 : chatQuestionIndex, transcript, honorific, lang);
    setFeedbackText(response);

    voiceService.stopListening();
    setIsListening(false);
    setIsSnehaSpeaking(true);

    snehaVoice.speak(response, lang, profile.voiceSpeed, () => {
      setIsSnehaSpeaking(false);
      if (sessionStage === 'stage1_chat') {
        setTimeout(() => {
          advanceChatQuestion();
        }, 1500);
      } else if (sessionStage === 'stage2_image') {
        setTimeout(() => {
          switchToStage3();
        }, 1800);
      }
    });
  }, [sessionStage, chatQuestionIndex, activeChat, honorific, lang, profile.voiceSpeed, advanceChatQuestion, switchToStage3, stage2Key, picture]);

  // "Who is with you in this picture?" — a tapped name, or a spoken answer that clearly names one choice.
  // Recorded as Photo Recall (right/wrong), then SNEHA names the person warmly and asks about the moment.
  const answerWho = (transcript: string, inputMode: 'voice' | 'tap') => {
    if (!picture?.who) return;
    if (autoAdvanceTimerRef.current) { clearTimeout(autoAdvanceTimerRef.current); autoAdvanceTimerRef.current = null; }
    const chosen = inputMode === 'tap' ? transcript.trim() : matchSpokenName(transcript, picture.who.choices);
    voiceService.stopListening();
    setIsListening(false);
    if (!chosen) {
      const tapMsg = lang === 'hi' ? `${honorific}, कृपया नीचे दिए नाम पर टैप कीजिए।`
        : lang === 'as' ? `${honorific}, তলৰ নামটোত টিপক।`
        : lang === 'lus' ? `${honorific}, a hnuaia hming hi hmet rawh.`
        : `${honorific}, please tap the name below.`;
      setFeedbackText(tapMsg);
      setIsSnehaSpeaking(true);
      snehaVoice.speak(tapMsg, lang, profile.voiceSpeed, () => setIsSnehaSpeaking(false));
      return;
    }
    const right = chosen === picture.photo.name;
    photoRecorder.answer(right, inputMode);
    photoRecorder.complete();
    logTurn('patient', transcript.trim(), inputMode === 'tap' ? 'tap' : 'browser', null);
    askingWhoRef.current = false;
    setWhoDoneFor(picture.photo.id);
    setShowPhotoHint(false);
    const fb = whoFeedback(lang, honorific, picture.photo, right);
    setFeedbackText(fb);
    setIsSnehaSpeaking(true);
    snehaVoice.speak(`${fb} ${picture.question.text}`, lang, profile.voiceSpeed, () => {
      setIsSnehaSpeaking(false);
      setLiveTranscript('');
      startListening();
    });
  };

  const showPictureHint = () => {
    if (!photoHintText) return;
    setShowPhotoHint(true);
    (askingWho ? photoRecorder : recorder).hint();
    voiceService.stopListening();
    setIsListening(false);
    setIsSnehaSpeaking(true);
    snehaVoice.speak(photoHintText, lang, profile.voiceSpeed, () => { setIsSnehaSpeaking(false); startListening(); });
  };


  // ──────────────────────────────────────────
  // VOICE CONVERSATION WITH GEMINI (services/voice; docs/VOICE_CONVERSATION.md)
  // SNEHA speaks the question, records the answer until a pause, Gemini proposes a checked reply and
  // at most 1–2 follow-ups; nothing is spoken without passing the checks. Falls back to the browser's
  // recogniser and fixed replies when not signed in, without voice consent, offline or on errors.
  // ──────────────────────────────────────────
  const qLang = toQuestionLanguage(lang);
  const phrases = PHRASES[qLang];
  const aiVoiceRef = useRef(false);
  const [voicePhase, setVoicePhase] = useState<'idle' | 'listening' | 'thinking'>('idle');
  const [followUpText, setFollowUpText] = useState<string | null>(null);
  const qStateRef = useRef<QuestionState | null>(null);
  const itemTextRef = useRef('');
  const previousRef = useRef<{ speaker: 'sneha' | 'patient'; text: string }[]>([]);
  const listenAbortRef = useRef<AbortController | null>(null);
  const finishRef = useRef<AbortController | null>(null);
  const answeredItemRef = useRef<string | null>(null);
  const turnNoRef = useRef(0);
  const easierDay = todayPlan?.context.state === 'some_effect' || todayPlan?.context.state === 'strong_effect';

  useEffect(() => {
    snehaVoice.setPatient(profile.id);
    geminiVoiceAvailable().then(ok => { aiVoiceRef.current = ok && canRecord(); }).catch(() => undefined);
  }, [profile.id]);

  // Today's questions, hints and fixed phrases are fetched once, so they play instantly (and offline later)
  useEffect(() => {
    snehaVoice.prefetch([...chatQuestions.flatMap(q => [q.text, q.hint]), ...phrases.thinking, phrases.sayAgain, phrases.noAnswer, phrases.comfort, phrases.moveOn], lang);
  }, [chatQuestions, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  // Each new question starts a fresh exchange
  useEffect(() => {
    qStateRef.current = startQuestion(activeChat.id, easierDay);
    itemTextRef.current = activeChat.text;
    previousRef.current = [{ speaker: 'sneha', text: activeChat.text }];
    answeredItemRef.current = null;
    setFollowUpText(null);
  }, [activeChat.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const logTurn = (speaker: 'sneha' | 'patient', text: string, source: ConversationTurn['source'], mood: ConversationTurn['mood']) => {
    if (sessionStage !== 'stage1_chat' || !text) return;
    const q = qStateRef.current;
    conversationRepository.add({
      id: newId(), patient_id: profile.id, session_id: null, question_id: q ? conversationItemId(q) : activeChat.id,
      turn_no: turnNoRef.current++, speaker, text, source, mood, at: new Date().toISOString()
    }).catch(() => undefined);
  };

  const sayAsync = (text: string) => new Promise<void>(resolve => {
    setIsSnehaSpeaking(true);
    snehaVoice.speak(text, lang, profile.voiceSpeed, () => { setIsSnehaSpeaking(false); resolve(); });
  });

  /** People, places, food and events the patient mentioned become unconfirmed Memory Bank suggestions. */
  const suggestMemories = (mentions: CheckedTurn['mentions']) => {
    const known = new Set(memoryBank.filter(m => m.patient_id === profile.id).flatMap(m => [m.title, m.person_name ?? '']).map(x => x.trim().toLowerCase()));
    for (const m of mentions) {
      if (m.kind === 'other' || known.has(m.name.toLowerCase())) continue;
      known.add(m.name.toLowerCase());
      addMemoryRecord({
        type: m.kind === 'person' ? 'person' : m.kind === 'place' ? 'place' : m.kind === 'food' ? 'food' : 'event',
        title: m.name, description: m.detail ?? '', language: lang, person_name: m.kind === 'person' ? m.name : null
      }, { source: 'patient_conversation' }).catch(() => undefined);
    }
  };

  const runSteps = async (steps: Step[], mentions: CheckedTurn['mentions'] = []) => {
    for (const step of steps) {
      if (step.type === 'record') {
        if (step.outcome === 'timeout') recorder.timeout(); else recorder.respond(step.outcome, { inputMode: 'voice' });
      } else if (step.type === 'say') {
        setFeedbackText(step.text);
        logTurn('sneha', step.text, 'app', null);
        previousRef.current.push({ speaker: 'sneha', text: step.text });
        await sayAsync(step.text);
      } else if (step.type === 'present_follow_up') {
        recorder.present(`chat-${chatQuestionIndex}-${step.itemId}`, step.itemId, 1, CONTENT_VERSION);
        itemTextRef.current = step.text;
        setFollowUpText(step.text);
        setFeedbackText('');
        setLiveTranscript('');
        logTurn('sneha', step.text, 'app', null);
        previousRef.current.push({ speaker: 'sneha', text: step.text });
        await sayAsync(step.text);
      } else if (step.type === 'suggest_memories') {
        suggestMemories(mentions);
      } else if (step.type === 'listen') {
        listenWithGemini();
        return;
      } else if (step.type === 'offer_taps') {
        return; // the on-screen answers, hint and mic stay available
      } else if (step.type === 'next_question') {
        setTimeout(() => advanceChatQuestion(), 600);
        return;
      } else if (step.type === 'end_conversation') {
        switchToStage2();
        return;
      }
    }
  };

  const listenWithGemini = async () => {
    const q = qStateRef.current;
    if (!q || sessionStage !== 'stage1_chat') { startBrowserListening(); return; }
    snehaVoice.stop();
    voiceService.stopListening();
    setErrorMessage(null);
    setLiveTranscript('');
    setIsListening(true);
    setVoicePhase('listening');
    const cancel = new AbortController();
    const finish = new AbortController();
    listenAbortRef.current = cancel;
    finishRef.current = finish;
    const heard = await recordAnswer({ signal: cancel.signal, finish: finish.signal });
    if (listenAbortRef.current === cancel) listenAbortRef.current = null;
    if (finishRef.current === finish) finishRef.current = null;
    setIsListening(false);
    if (cancel.signal.aborted) { setVoicePhase('idle'); return; } // answered by tap, or the screen moved on

    if (heard.kind === 'unavailable') {
      aiVoiceRef.current = false;
      setVoicePhase('idle');
      setErrorMessage(heard.message);
      return;
    }
    if (heard.kind === 'no_speech') {
      setVoicePhase('idle');
      const r = afterSilence(q, phrases);
      qStateRef.current = r.state;
      await runSteps(r.steps);
      return;
    }

    setVoicePhase('thinking');
    // A short spoken acknowledgement while Gemini listens to the recording
    const filler = sayAsync(phrases.thinking[turnNoRef.current % phrases.thinking.length]);
    let turn: CheckedTurn | null = null;
    try {
      const api = await getCloudApi();
      if (!api) throw new Error('cloud not configured');
      const out = await api.voiceTurn({
        audio: await blobToBase64(heard.blob), mime_type: heard.mimeType, language: qLang, honorific,
        question: { text: itemTextRef.current, topic: null }, previous: previousRef.current.slice(-6),
        topics_to_avoid: profile.topicsToAvoid ?? [], follow_ups_used: q.followUpsUsed, max_follow_ups: q.maxFollowUps,
        fallback_reply: activeChat.reply || undefined
      });
      turn = out.turn;
    } catch (e) {
      // Limits, configuration or sign-in problems: use the device's recogniser for the rest of this session
      if (e instanceof ApiClientError && [401, 403, 429, 503].includes(e.status)) aiVoiceRef.current = false;
    }
    await filler;
    setVoicePhase('idle');
    if (!turn) {
      // Not understood in time: ask once more, using the browser's recogniser
      setFeedbackText(phrases.sayAgain);
      await sayAsync(phrases.sayAgain);
      startBrowserListening();
      return;
    }
    if (turn.transcript) {
      setLiveTranscript(turn.transcript);
      logTurn('patient', turn.transcript, 'gemini', turn.mood);
      previousRef.current.push({ speaker: 'patient', text: turn.transcript });
    }
    answeredItemRef.current = `${sessionStage}:${chatQuestionIndex}:${stage2Key}`;
    const r = afterAnswer(q, turn, phrases);
    qStateRef.current = r.state;
    await runSteps(r.steps, turn.mentions);
  };

  // Listening: Gemini for the Stage 1 conversation when available, otherwise the browser's recogniser
  const startListening = () => {
    if (sessionStage === 'stage1_chat' && aiVoiceRef.current) { listenWithGemini(); return; }
    startBrowserListening();
  };

  // Browser speech recognition with 30-second auto-advance (fallback)
  const startBrowserListening = () => {
    if (sessionStage === 'stage_completed') return;

    snehaVoice.stop();
    setIsSnehaSpeaking(false);
    setLiveTranscript('');
    setErrorMessage(null);
    setIsListening(true);

    // Clear any previous auto-advance timer
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }

    // Set 30-second auto-advance timer for no-input scenario
    autoAdvanceTimerRef.current = setTimeout(() => {
      autoAdvanceTimerRef.current = null;
      // No input received in 30 seconds — announce and move on (recorded as no answer, not a wrong one)
      if (sessionStage === 'stage2_image' && askingWhoRef.current) photoRecorder.timeout();
      else recorder.timeout();
      voiceService.stopListening();
      setIsListening(false);
      setLiveTranscript('');

      const movingOnMsg = lang === 'as'
        ? `কোনো উত্তৰ পোৱা নগ'ল, ${honorific}। পৰৱৰ্তী প্ৰশ্নলৈ আগবাঢ়িছোঁ।`
        : lang === 'hi'
        ? `कोई जवाब नहीं मिला, ${honorific}। अगले प्रश्न पर जा रहे हैं।`
        : lang === 'lus'
        ? `Chhanna engmah a awm lo, ${honorific}. Zawhna dawt lehah kal mek a ni.`
        : `No response received, ${honorific}. Moving to the next question.`;

      setIsSnehaSpeaking(true);
      setFeedbackText(movingOnMsg);
      snehaVoice.speak(movingOnMsg, lang, profile.voiceSpeed, () => {
        setIsSnehaSpeaking(false);
        if (sessionStage === 'stage1_chat') {
          advanceChatQuestion();
        } else if (sessionStage === 'stage2_image') {
          switchToStage3();
        }
      });
    }, 30000);

    const started = voiceService.startListening(
      recognitionLangRef.current,
      (transcript, isFinal) => {
        setLiveTranscript(transcript);

        // Patient started speaking — cancel auto-advance timer
        if (autoAdvanceTimerRef.current && transcript.trim().length > 2) {
          clearTimeout(autoAdvanceTimerRef.current);
          autoAdvanceTimerRef.current = null;
        }

        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);

        if (transcript.trim().length > 3) {
          silenceTimerRef.current = setTimeout(() => {
            handleProcessAnswer(transcript.trim());
          }, 1900);
        }

        if (isFinal && transcript.trim().length > 3) {
          if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
          handleProcessAnswer(transcript.trim());
        }
      },
      (err) => {
        console.warn('SpeechRecognition notification:', err);
        // Do not block UI on gentle no-speech — let auto-advance handle it
        if (err.includes('No speech was detected')) {
          setIsListening(false);
          // Don't clear auto-advance timer, let it fire
        } else {
          // Not understood: recorded so it is never mistaken for a wrong answer
          recorder.respond('recognition_failed', { inputMode: 'voice' });
          setErrorMessage(err);
          setIsListening(false);
        }
      },
      () => {
        setIsListening(false);
      }
    );

    if (!started) {
      setIsListening(false);
    }
  };

  // Centerpiece Mic Toggle
  const handleManualMicPress = () => {
    if (isListening && finishRef.current) {
      finishRef.current.abort(); // "I'm done": send what was said
      return;
    }
    if (isListening) {
      voiceService.stopListening();
      setIsListening(false);
      if (liveTranscript.trim()) {
        handleProcessAnswer(liveTranscript.trim());
      }
    } else if (isSnehaSpeaking) {
      snehaVoice.stop();
      setIsSnehaSpeaking(false);
      startListening();
    } else {
      startListening();
    }
  };

  // Story Narration Toggle
  const toggleReadStoryAloud = () => {
    if (isReadingStoryAloud || isSnehaSpeaking) {
      snehaVoice.stop();
      setIsReadingStoryAloud(false);
      setIsSnehaSpeaking(false);
    } else {
      voiceService.stopListening();
      setIsListening(false);
      setIsReadingStoryAloud(true);
      setIsSnehaSpeaking(true);

      const storyNarration = `${selectedStory.title}. ${selectedStory.narrative}`;
      snehaVoice.speak(storyNarration, lang, profile.voiceSpeed * 0.9, () => {
        setIsReadingStoryAloud(false);
        setIsSnehaSpeaking(false);
      });
    }
  };

  const handleRestartSession = () => {
    recorder.dispose(); // an unfinished session ends as abandoned; the next question starts a new one
    snehaVoice.stop();
    voiceService.stopListening();
    if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
    setIsMemoryRecallFocus(false);
    setSessionStage('stage1_chat');
    setChatQuestionIndex(0);
    setCurrentImageIndex(0);
    setLiveTranscript('');
    setFeedbackText('');
    setStoryAnswerFeedback(null);
    setIsReadingStoryAloud(false);
    setErrorMessage(null);
    hasSpokenInitialRef.current = false;
  };

  // Quick Voice Shortcut chips for testing/accessibility (Fully Localized)
  const quickVoiceChips = sessionStage === 'stage1_chat'
    ? activeChat.builtinIndex === null
      ? activeChat.chips
      : activeChat.builtinIndex === 0
      ? ui.quickVoiceChipsQ1
      : activeChat.builtinIndex === 1
      ? ui.quickVoiceChipsQ2
      : ui.quickVoiceChipsQ3
    : sessionStage === 'stage2_image'
    ? picture ? (askingWho ? picture.who!.choices : picture.question.chips) : ui.quickVoiceChipsStage2
    : ui.quickVoiceChipsStage3;

  return (
    <div className="min-h-screen flex flex-col relative select-none overflow-x-hidden animate-in fade-in duration-300">
      
      {/* ──────────────────────────────────────────
          TOP DASHBOARD (WITH LANGUAGE SELECTOR & ACTIVITIES BUTTON)
         ────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 bg-black/80 backdrop-blur-xl border-b border-amber-400/40 px-4 sm:px-8 py-3 shadow-2xl">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          
          {/* Senior Greeting */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 border-2 border-amber-300 flex items-center justify-center text-white shadow-md">
              <Heart className="w-5 h-5 text-white fill-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base sm:text-lg font-black text-white tracking-tight drop-shadow-md">
                  {ui.greeting(honorific)}
                </span>
                <span className="hidden sm:inline-block px-3 py-0.5 rounded-full bg-amber-400/25 text-amber-200 border border-amber-400/50 text-[11px] font-black">
                  {sessionStage === 'stage1_chat' && ui.questionNumberBadge(chatQuestionIndex + 1, chatQuestions.length)}
                  {sessionStage === 'stage2_image' && ui.stage2Badge}
                  {sessionStage === 'stage3_story' && ui.stage3Badge}
                  {sessionStage === 'stage_completed' && ui.completedBadge}
                </span>
              </div>
              <p className="text-[11px] text-white/70">
                {ui.lovingCareSetBy(caregiverProfile.name)}
              </p>
            </div>
          </div>

          {/* TOP DASHBOARD ACTIONS: LANGUAGE SELECTOR + ACTIVITIES BUTTON + CAREGIVER SETTINGS */}
          <div className="flex items-center gap-2.5">
            
            {/* 🌐 LANGUAGE SELECTOR DROPDOWN ON PATIENT SCREEN 🌐 */}
            <div className="flex items-center gap-1.5 bg-white/10 hover:bg-white/15 rounded-xl px-2.5 py-1.5 border border-white/25 transition shadow-xs">
              <Globe className="w-3.5 h-3.5 text-amber-300 flex-shrink-0" />
              <select
                id="patient-language-selector"
                value={lang}
                onChange={(e) => handleSelectLanguage(e.target.value as SupportedLanguage)}
                className="bg-transparent text-white font-black text-xs outline-none cursor-pointer"
                title="Change Interface Language"
              >
                <option value="as" className="bg-slate-900 text-white font-bold">অসমীয়া (AS)</option>
                <option value="hi" className="bg-slate-900 text-white font-bold">हिंदी (HI)</option>
                <option value="lus" className="bg-slate-900 text-white font-bold">Mizo (LUS)</option>
                <option value="en" className="bg-slate-900 text-white font-bold">English (EN)</option>
              </select>
            </div>

            {/* ⭐ ACTIVITIES OPTION IN TOP DASHBOARD ⭐ */}
            <button
              id="top-dashboard-activities-button"
              onClick={() => setShowActivitiesModal(true)}
              className="px-3.5 sm:px-5 py-2 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:brightness-110 text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg border-2 border-purple-300/50 transition active:scale-95 cursor-pointer ring-2 ring-purple-400/30"
              title="Open Cognitive Activities Hub"
            >
              <Sparkles className="w-4 h-4 text-purple-200 animate-pulse" />
              <span>{ui.activitiesBtn}</span>
            </button>

            {/* Caregiver Settings Button */}
            <button
              onClick={() => setShowExitConfirm(true)}
              className="px-3 sm:px-4 py-2 rounded-xl bg-black/50 hover:bg-black/70 text-white/90 hover:text-white border border-white/30 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              title="Return to Caregiver Setup"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">{ui.caregiverBtn}</span>
            </button>

          </div>

        </div>
      </header>

      {/* ──────────────────────────────────────────
          MAIN STAGE CONTAINER
          (All top floating icons/pills removed for clean layout)
         ────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col justify-between max-w-3xl mx-auto w-full px-4 py-6 select-none">
        {speechUnavailableLanguage && (
          <div role="status" className="mb-3 px-4 py-2.5 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 text-sm font-bold text-center">
            🔇 {LOCALE_PACKS[speechUnavailableLanguage].nativeName}: spoken prompts are not available on this device. Please read the words on the screen.
          </div>
        )}
        
        {sessionStage !== 'stage_completed' ? (
          <>
            {/* CENTER: DYNAMIC CARD WITH ULTRA-VISIBLE CREAM BACKGROUND */}
            <div className="w-full flex flex-col items-center my-auto">
              
              {/* ──────────────────────────────────────────
                  STAGE 1: 3 CHAT QUESTIONS (CREAM THEME)
                 ────────────────────────────────────────── */}
              {sessionStage === 'stage1_chat' && (
                <div className="w-full bg-[#FFFDF6] border-2 border-amber-400/80 rounded-3xl p-6 sm:p-8 shadow-[0_25px_60px_rgba(0,0,0,0.65)] text-center space-y-5 text-slate-900 relative overflow-hidden transition-all duration-300 animate-in fade-in">
                  
                  {/* Glowing top accent banner */}
                  <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500" />

                  {/* Header Badge */}
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-100 text-amber-950 text-xs font-black border border-amber-300">
                      <MessageSquare className="w-3.5 h-3.5 text-amber-700" />
                      <span>{ui.stage1ChatTitle(chatQuestionIndex + 1, chatQuestions.length)}</span>
                    </div>

                    <span className="text-xs font-black text-amber-900 bg-amber-100/90 px-3 py-1 rounded-full border border-amber-300">
                      {ui.questionNumberBadge(chatQuestionIndex + 1, chatQuestions.length)}
                    </span>
                  </div>

                  {/* Spoken Question Box - Warm Parchment with Deep Black/Slate Text */}
                  <div className="p-5 sm:p-6 rounded-2xl bg-[#FFF8E7] border-2 border-[#EBDCB9] shadow-sm space-y-3">
                    <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-[#1C1917] tracking-tight leading-snug">
                      "{followUpText ?? chatQuestionText}"
                    </h2>

                    {/* Hint & Repeat Controls */}
                    <div className="flex items-center justify-center gap-2 pt-1">
                      <button
                        onClick={speakCurrentStagePrompt}
                        className="px-3.5 py-1.5 rounded-full bg-white hover:bg-amber-50 text-amber-900 border border-amber-300 text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-amber-700" />
                        <span>{ui.repeatBtn}</span>
                      </button>

                      <button
                        onClick={toggleChatHint}
                        className={`px-3.5 py-1.5 rounded-full border text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95 ${
                          showChatHint 
                            ? 'bg-amber-400 text-slate-950 border-amber-500 font-extrabold ring-2 ring-amber-300'
                            : 'bg-amber-100/90 hover:bg-amber-200 text-amber-950 border-amber-300'
                        }`}
                      >
                        <Lightbulb className={`w-3.5 h-3.5 ${showChatHint ? 'fill-slate-950 text-slate-950' : 'text-amber-700 animate-pulse'}`} />
                        <span>{showChatHint ? ui.hideHintBtn : ui.needHintBtn}</span>
                      </button>
                    </div>
                  </div>

                  {/* Gentle Hint Card */}
                  {showChatHint && (
                    <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border-2 border-amber-400 text-left animate-in fade-in slide-in-from-top-2 duration-300 shadow-md space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-amber-900 text-xs font-black uppercase tracking-wider">
                          <Lightbulb className="w-4 h-4 text-amber-600 fill-amber-500" />
                          <span>{ui.hintTitle}</span>
                        </div>
                        <button
                          onClick={() => setShowChatHint(false)}
                          className="text-xs font-bold text-amber-800 hover:text-amber-950 px-2 py-0.5 rounded-full bg-amber-200/60 cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                      <p className="text-sm sm:text-base text-slate-900 font-bold leading-relaxed">
                        "{getChatHintText()}"
                      </p>
                      <button
                        onClick={speakChatHint}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition active:scale-95 shadow-xs cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-slate-950" />
                        <span>{ui.listenToHintBtn}</span>
                      </button>
                    </div>
                  )}

                  {/* Real-time Subtitles of what the senior says */}
                  {(isListening || liveTranscript) && (
                    <div className="p-4 rounded-2xl bg-[#FEF3C7] border-2 border-[#F59E0B] text-left shadow-sm animate-in fade-in">
                      <div className="flex items-center justify-between mb-1.5">
                        <p className="text-[11px] uppercase tracking-wider text-[#92400E] font-black flex items-center gap-1.5">
                          <Radio className="w-3.5 h-3.5 animate-pulse text-[#D97706]" />
                          <span>{ui.heardVoice}</span>
                        </p>
                        <span className="text-[10px] text-[#92400E] font-bold">
                          {isListening ? ui.listeningLive : ui.captured}
                        </span>
                      </div>
                      <p className="text-base sm:text-lg text-[#1E293B] font-black italic leading-relaxed">
                        {liveTranscript || ui.listeningPrompt}
                      </p>
                    </div>
                  )}

                  {/* SNEHA Personalized Voice Response Box */}
                  {feedbackText && !isListening && (
                    <div className="p-4 sm:p-5 rounded-2xl bg-[#ECFDF5] border-2 border-[#10B981] text-left animate-in fade-in space-y-1.5 shadow-sm">
                      <div className="flex items-center gap-1.5 text-[#065F46] text-xs font-black">
                        <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                        <span>{ui.snehaResponseTitle}</span>
                      </div>
                      <p className="text-sm sm:text-base text-[#064E3B] font-black leading-relaxed">
                        {feedbackText}
                      </p>
                    </div>
                  )}

                  {/* Quick-Tap Speech Chips (Allows instant voice simulation or tapping) */}
                  <div className="pt-1">
                    <p className="text-[11px] text-slate-500 font-bold mb-2">
                      {ui.sampleAnswerPrompt}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {quickVoiceChips.map((chip, idx) => (
                        <button
                          key={idx}
                          onClick={() => {
                            setLiveTranscript(chip);
                            handleProcessAnswer(chip, 'tap');
                          }}
                          className="px-3 py-1.5 rounded-full bg-white hover:bg-amber-100/70 border-2 border-amber-300 text-slate-900 text-xs font-bold transition shadow-xs cursor-pointer hover:border-amber-500 active:scale-95"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Question Progression Button */}
                  <div className="pt-2 flex items-center justify-center">
                    <button
                      onClick={advanceChatQuestion}
                      className="px-7 py-3 rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:brightness-105 text-white font-black text-xs sm:text-sm shadow-xl flex items-center gap-2 transition active:scale-95 cursor-pointer ring-4 ring-amber-300/40"
                    >
                      {chatQuestionIndex < lastChatIndex ? (
                        <span>{ui.nextQuestionBtn()}</span>
                      ) : (
                        <>
                          <ImageIcon className="w-4 h-4" />
                          <span>{ui.proceedToStage2Btn}</span>
                        </>
                      )}
                    </button>
                  </div>

                </div>
              )}

              {/* ──────────────────────────────────────────
                  STAGE 2: IMAGE-BASED RECALL (CREAM THEME)
                 ────────────────────────────────────────── */}
              {sessionStage === 'stage2_image' && (
                <div className="w-full bg-[#FFFDF6] border-2 border-purple-400/80 rounded-3xl p-5 sm:p-7 shadow-[0_25px_60px_rgba(0,0,0,0.65)] text-center space-y-4 text-slate-900 relative overflow-hidden transition-all duration-300 animate-in fade-in">
                  
                  <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-purple-500 via-indigo-400 to-purple-500" />

                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-100 text-purple-950 text-xs font-black border border-purple-300">
                      <ImageIcon className="w-3.5 h-3.5 text-purple-700" />
                      <span>{ui.stage2Title}</span>
                    </div>

                    <span className="text-xs font-black text-purple-800 bg-purple-50 px-2.5 py-1 rounded-lg border border-purple-200">
                      {ui.focusModeActive}
                    </span>
                  </div>

                  {/* High-Resolution Cultural Photograph */}
                  <div className="relative rounded-2xl overflow-hidden shadow-xl border-2 border-[#EBDCB9] max-h-56 sm:max-h-64 w-full bg-black/10 flex items-center justify-center">
                    {picture ? (
                      <MediaImage mediaId={picture.photo.mediaId} url={picture.photo.photoUrl} alt={imageTitle} name={picture.photo.name ?? picture.photo.title}
                        className="w-full h-56 sm:h-64 object-cover" />
                    ) : (
                      <img
                        src={currentImage.imageUrl}
                        alt={imageTitle}
                        className="w-full h-full object-cover max-h-56 sm:max-h-64 transition transform hover:scale-105 duration-700"
                      />
                    )}
                    {/* The caption would give away the name while asking who it is */}
                    {!askingWho && (
                      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-3 text-left">
                        <span className="text-xs sm:text-sm font-black text-amber-200 drop-shadow-md">
                          {imageTitle}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Prompt */}
                  <div className="p-4 rounded-2xl bg-[#FFF8E7] border-2 border-[#EBDCB9] shadow-sm">
                    <h2 className="text-lg sm:text-xl md:text-2xl font-black text-[#1C1917] tracking-tight leading-snug" data-testid="picture-question">
                      "{imagePromptText}"
                    </h2>
                    {photoHintText && (
                      showPhotoHint
                        ? <p className="mt-2 text-sm font-bold text-[#92400E]" data-testid="picture-hint">💡 {photoHintText}</p>
                        : <button type="button" onClick={showPictureHint} className="mt-2 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold">{ui.needHintBtn}</button>
                    )}
                  </div>

                  {/* Real-time Subtitles */}
                  {(isListening || liveTranscript) && (
                    <div className="p-4 rounded-2xl bg-[#FEF3C7] border-2 border-[#F59E0B] text-left shadow-sm animate-in fade-in">
                      <div className="flex items-center justify-between mb-1.5">
                        <p className="text-[11px] uppercase tracking-wider text-[#92400E] font-black flex items-center gap-1.5">
                          <Radio className="w-3.5 h-3.5 animate-pulse text-[#D97706]" />
                          <span>{ui.heardVoice}</span>
                        </p>
                        <span className="text-[10px] text-[#92400E] font-bold">
                          {isListening ? ui.listeningLive : ui.captured}
                        </span>
                      </div>
                      <p className="text-base sm:text-lg text-[#1E293B] font-black italic leading-relaxed">
                        {liveTranscript || ui.listeningPrompt}
                      </p>
                    </div>
                  )}

                  {/* Feedback */}
                  {feedbackText && !isListening && (
                    <div className="p-4 rounded-2xl bg-[#ECFDF5] border-2 border-[#10B981] text-left animate-in fade-in space-y-1.5 shadow-sm">
                      <div className="flex items-center gap-1.5 text-[#065F46] text-xs font-black">
                        <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                        <span>{ui.snehaResponseTitle}</span>
                      </div>
                      <p className="text-sm sm:text-base text-[#064E3B] font-black leading-relaxed">
                        {feedbackText}
                      </p>
                    </div>
                  )}

                  {/* Quick-tap suggestions */}
                  <div className="pt-1">
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {quickVoiceChips.map((chip, idx) => (
                        <button
                          key={idx}
                          onClick={() => {
                            setLiveTranscript(chip);
                            handleProcessAnswer(chip, 'tap');
                          }}
                          className="px-3 py-1.5 rounded-full bg-white hover:bg-purple-50 border-2 border-purple-300 text-slate-900 text-xs font-bold transition shadow-xs cursor-pointer hover:border-purple-500 active:scale-95"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Navigation */}
                  <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                    <button
                      onClick={() => {
                        if (picture) {
                          if (askingWho) photoRecorder.skip(); // not answered: never counted as wrong
                          nextPicture();
                        } else {
                          setCurrentImageIndex(prev => (prev + 1) % RECALL_IMAGES.length);
                        }
                        setShowPhotoHint(false);
                        setLiveTranscript('');
                        setFeedbackText('');
                        setTimeout(() => speakCurrentStagePrompt(), 300);
                      }}
                      disabled={picture !== null && pictureCount < 2}
                      className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold border border-slate-300 transition cursor-pointer"
                    >
                      <span>{ui.tryAnotherPictureBtn}</span>
                    </button>

                    <button
                      onClick={switchToStage3}
                      className="px-7 py-3 rounded-full bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:brightness-105 text-white font-black text-xs sm:text-sm shadow-xl flex items-center gap-2 transition active:scale-95 cursor-pointer ring-4 ring-purple-300/40"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>{ui.proceedToStage3Btn}</span>
                    </button>
                  </div>

                </div>
              )}

              {/* ──────────────────────────────────────────
                  STAGE 3: CULTURAL STORY & REMINISCENCE (CREAM THEME)
                 ────────────────────────────────────────── */}
              {sessionStage === 'stage3_story' && (
                <div className="w-full bg-[#FFFDF6] border-2 border-emerald-500/80 rounded-3xl p-5 sm:p-7 shadow-[0_25px_60px_rgba(0,0,0,0.65)] text-center space-y-4 text-slate-900 relative overflow-hidden transition-all duration-300 animate-in fade-in">
                  
                  <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600" />

                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-950 text-xs font-black border border-emerald-300">
                      <BookOpen className="w-3.5 h-3.5 text-emerald-700" />
                      <span>{ui.stage3Title}</span>
                    </div>

                    <span className="text-xs font-black text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                      {ui.storyTimeBadge}
                    </span>
                  </div>

                  {/* Story Header & Audio Narration Trigger */}
                  <div className="flex items-center justify-between gap-3 text-left border-b border-amber-200/70 pb-3">
                    <div>
                      <h3 className="text-lg sm:text-xl font-black text-[#1C1917]">
                        {selectedStory.title}
                      </h3>
                      <span className="text-xs font-bold text-amber-800 bg-amber-100/80 px-2.5 py-0.5 rounded-full mt-1 inline-block">
                        {selectedStory.regionHint}
                      </span>
                    </div>

                    <button
                      onClick={toggleReadStoryAloud}
                      className={`px-4 py-2 rounded-2xl flex items-center gap-1.5 text-xs font-black transition cursor-pointer shadow-md ${
                        isReadingStoryAloud
                          ? 'bg-rose-500 text-white animate-pulse'
                          : 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:brightness-105'
                      }`}
                    >
                      {isReadingStoryAloud ? (
                        <>
                          <Pause className="w-4 h-4" />
                          <span>{ui.readingStoryToYou}</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4" />
                          <span>{ui.listenStoryBtn}</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Story Narrative Box */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-[#FFF8E7] border-2 border-[#EBDCB9] text-left shadow-sm max-h-56 overflow-y-auto space-y-2">
                    <p className="text-sm sm:text-base text-[#1C1917] font-semibold leading-relaxed">
                      {selectedStory.narrative}
                    </p>
                  </div>

                  {/* Story Question */}
                  {selectedStory.questions[0] && (
                    <div className="p-4 rounded-2xl bg-[#FEF3C7] border-2 border-[#F59E0B] text-left space-y-3 shadow-sm">
                      <div className="flex items-center gap-1.5 text-[#92400E] text-xs font-black">
                        <Sparkles className="w-4 h-4 text-[#D97706]" />
                        <span>{ui.reflectionQuestionTitle}</span>
                      </div>
                      <p className="text-sm sm:text-base text-[#1C1917] font-black">
                        {selectedStory.questions[0].question}
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {selectedStory.questions[0].options.slice(0, 2).map((opt, idx) => (
                          <button
                            key={idx}
                            onClick={() => {
                              const isCorrect = idx === selectedStory.questions[0].correctIndex;
                              // Only two options are shown; if the right one is not among them the answer cannot be scored
                              if (selectedStory.questions[0].correctIndex < 2) recorder.answer(isCorrect, 'tap');
                              else recorder.respond('unscorable', { inputMode: 'tap' });
                              const reply = isCorrect
                                ? (lang === 'as' ? `অতি উত্তম স্মৃতি! ${selectedStory.questions[0].explanation}` : lang === 'hi' ? `शानदार स्मृति! ${selectedStory.questions[0].explanation}` : lang === 'lus' ? `A dik thlap e! ${selectedStory.questions[0].explanation}` : `Excellent memory! ${selectedStory.questions[0].explanation}`)
                                : (lang === 'as' ? `ধন্যবাদ কোৱাৰ বাবে! ${selectedStory.questions[0].explanation}` : lang === 'hi' ? `साझा करने के लिए धन्यवाद! ${selectedStory.questions[0].explanation}` : lang === 'lus' ? `I ti tha e! ${selectedStory.questions[0].explanation}` : `Thank you for sharing! ${selectedStory.questions[0].explanation}`);
                              setStoryAnswerFeedback(reply);
                              snehaVoice.speak(reply, lang, profile.voiceSpeed);
                            }}
                            className="p-3 rounded-xl bg-white hover:bg-amber-50 text-slate-900 border-2 border-amber-300 font-black text-xs sm:text-sm text-left transition cursor-pointer shadow-sm hover:border-amber-500"
                          >
                            {opt}
                          </button>
                        ))}
                      </div>

                      {storyAnswerFeedback && (
                        <div className="p-3 rounded-xl bg-emerald-100 border border-emerald-400 text-[#064E3B] text-xs font-bold flex items-center gap-2 animate-in fade-in">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                          <span>{storyAnswerFeedback}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Complete */}
                  <div className="pt-2 flex justify-center">
                    <button
                      onClick={handleSessionComplete}
                      className="px-8 py-3.5 rounded-full bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:brightness-105 text-white font-black text-sm sm:text-base shadow-2xl flex items-center gap-2.5 transition active:scale-95 cursor-pointer ring-4 ring-emerald-300/40"
                    >
                      <Award className="w-5 h-5 animate-bounce" />
                      <span>{ui.completeCareSessionBtn}</span>
                    </button>
                  </div>

                </div>
              )}

              {/* Error Notice */}
              {errorMessage && (
                <div className="mt-2 text-xs text-rose-300 bg-rose-950/80 p-2.5 rounded-xl border border-rose-500/30 flex items-center justify-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

            </div>

            {/* BOTTOM: SOLE MAJESTIC "PRESS TO TALK" CENTERPIECE */}
            <div className="flex flex-col items-center gap-2.5 pt-4 pb-2">
              <div className="relative flex items-center justify-center">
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

                <button
                  id="sole-press-to-talk-button"
                  onClick={handleManualMicPress}
                  className={`relative z-10 w-28 h-28 sm:w-36 sm:h-36 rounded-full flex flex-col items-center justify-center gap-1 text-white font-black shadow-2xl transition-all duration-300 active:scale-95 cursor-pointer ${
                    isListening
                      ? 'bg-gradient-to-tr from-rose-600 via-red-500 to-orange-500 ring-8 ring-rose-400/60 shadow-[0_0_40px_rgba(244,63,94,0.6)]'
                      : isSnehaSpeaking
                        ? 'bg-gradient-to-tr from-emerald-600 via-teal-500 to-cyan-500 ring-8 ring-emerald-400/60 shadow-[0_0_40px_rgba(16,185,129,0.6)]'
                        : 'bg-gradient-to-tr from-amber-600 via-amber-500 to-orange-400 hover:brightness-110 ring-8 ring-white/30 hover:ring-amber-300/60 shadow-amber-500/40'
                  }`}
                  title={isListening ? ui.micListening : isSnehaSpeaking ? ui.micSpeaking : ui.micTapToTalk}
                >
                  <div className="p-2 rounded-full bg-black/20">
                    <Mic className={`w-7 h-7 sm:w-9 sm:h-9 text-white ${isListening ? 'animate-pulse' : ''}`} />
                  </div>
                  <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-white drop-shadow-md text-center px-2">
                    {isListening ? ui.listeningLive : isSnehaSpeaking ? ui.micSpeaking : ui.micTapToTalk}
                  </span>
                </button>
              </div>

              <p role="status" aria-live="polite" data-testid="voice-status" className="text-white/85 text-xs font-bold text-center bg-black/45 backdrop-blur-md px-4 py-1 rounded-full border border-white/20">
                {voicePhase === 'thinking' ? phrases.thinkingStatus : voicePhase === 'listening' ? phrases.listening : ui.micSuggestionHint}
              </p>
            </div>
          </>
        ) : (
          /* SESSION COMPLETED CELEBRATION CARD */
          <div className="flex-1 flex items-center justify-center animate-in zoom-in-95 duration-500 py-6">
            <div className="w-full max-w-xl bg-[#FFFDF6] border-2 border-emerald-500/80 rounded-3xl p-8 shadow-[0_25px_70px_rgba(0,0,0,0.7)] text-center space-y-6 text-slate-900">
              
              <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-700 border-2 border-emerald-400 flex items-center justify-center mx-auto shadow-xl">
                <Award className="w-10 h-10 animate-bounce" />
              </div>

              <div className="space-y-2">
                <div className="inline-block px-4 py-1.5 rounded-full bg-emerald-100 text-emerald-950 border border-emerald-400 text-xs font-black uppercase tracking-wide">
                  🌟 {ui.sessionCompletedTitle}
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-[#1C1917]">
                  {ui.congratulations(honorific)}
                </h2>
                <p className="text-sm sm:text-base text-slate-700 font-semibold">
                  {ui.sessionCompletedSubtitle}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
                <div className="p-3.5 rounded-2xl bg-[#FFF8E7] border-2 border-[#EBDCB9]">
                  <div className="flex items-center gap-1.5 font-black text-amber-900 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-amber-600 flex-shrink-0" />
                    <span>{ui.part1Badge}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 font-bold mt-1">
                    {ui.part1Desc}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#FFF8E7] border-2 border-[#EBDCB9]">
                  <div className="flex items-center gap-1.5 font-black text-purple-900 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-purple-600 flex-shrink-0" />
                    <span>{ui.part2Badge}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 font-bold mt-1">
                    {ui.part2Desc}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#FFF8E7] border-2 border-[#EBDCB9]">
                  <div className="flex items-center gap-1.5 font-black text-emerald-900 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>{ui.part3Badge}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 font-bold mt-1">
                    {ui.part3Desc}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <button
                  onClick={handleRestartSession}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-black text-sm shadow-xl transition active:scale-95 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{ui.startAnotherSessionBtn}</span>
                </button>

                <button
                  onClick={() => {
                    setIsMemoryRecallFocus(false);
                    exitPatientSession();
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-xs border border-slate-300 transition active:scale-95 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>{ui.returnToCaregiverBtn}</span>
                </button>
              </div>

            </div>
          </div>
        )}

      </main>

      {/* ──────────────────────────────────────────
          ⭐ ACTIVITIES MODAL (ACCESSIBLE FROM TOP DASHBOARD) ⭐
         ────────────────────────────────────────── */}
      {showActivitiesModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-[#FFFDF6] rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border-2 border-purple-400/80 space-y-5 text-slate-900 max-h-[90vh] overflow-y-auto">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-slate-900">
                    {ui.activitiesModalTitle}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {ui.activitiesModalSubtitle}
                  </p>
                </div>
              </div>

              <button
                onClick={() => {
                  setShowActivitiesModal(false);
                  setActiveCognitiveActivity(null);
                }}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                title={ui.closeBtn}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* If an activity is selected, render it inside modal */}
            {activeCognitiveActivity ? (
              <div className="space-y-4">
                <button
                  onClick={() => setActiveCognitiveActivity(null)}
                  className="px-4 py-2 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-900 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <span>← {uiLang === 'as' ? 'খেলৰ তালিকালৈ উভতি যাওক' : uiLang === 'hi' ? 'गतिविधि सूची पर वापस' : uiLang === 'lus' ? 'Games list-ah kir rawh' : 'Back to Activity List'}</span>
                </button>

                {activeCognitiveActivity === 'photo_recall' && (
                  <PhotoRecall onFinish={() => setActiveCognitiveActivity(null)} />
                )}
                {activeCognitiveActivity === 'story_recall' && (
                  <StoryRecall onFinish={() => setActiveCognitiveActivity(null)} />
                )}
                {activeCognitiveActivity === 'routine_recall' && (
                  <RoutineRecall onFinish={() => setActiveCognitiveActivity(null)} />
                )}
                {activeCognitiveActivity === 'object_recognition' && (
                  <ObjectRecognition onFinish={() => setActiveCognitiveActivity(null)} />
                )}
                {activeCognitiveActivity === 'pattern_sequence' && (
                  <PatternSequence onFinish={() => setActiveCognitiveActivity(null)} />
                )}
              </div>
            ) : (
              /* Grid of Activities */
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                
                {/* 1. Photo Recall */}
                <button
                  onClick={() => setActiveCognitiveActivity('photo_recall')}
                  className="p-4 rounded-2xl bg-[#FFF8E7] hover:bg-amber-100/70 border-2 border-amber-300 text-left transition flex items-start gap-3.5 shadow-sm cursor-pointer hover:scale-102"
                >
                  <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center flex-shrink-0">
                    <Camera className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-slate-900">
                      {uiLang === 'as' ? 'ছবি আৰু স্মৃতি পৰীক্ষা' : uiLang === 'hi' ? 'चित्र एवं स्मृति स्मरण' : uiLang === 'lus' ? 'Thlalak leh hriatna' : 'Photo & Memory Recall'}
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {uiLang === 'as' ? 'চিনাকি ছবি আৰু পৰিয়ালৰ মুখ চিনি পাওক' : uiLang === 'hi' ? 'पारिवारिक चेहरे व जानी-पहचानी तस्वीरें पहचानें' : uiLang === 'lus' ? 'Chhungte leh hmun mawi hriat chianna' : 'Recognize family faces & nostalgic hometown scenes'}
                    </p>
                  </div>
                </button>

                {/* 2. Story Recall */}
                <button
                  onClick={() => setActiveCognitiveActivity('story_recall')}
                  className="p-4 rounded-2xl bg-[#FFF8E7] hover:bg-amber-100/70 border-2 border-amber-300 text-left transition flex items-start gap-3.5 shadow-sm cursor-pointer hover:scale-102"
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-slate-900">
                      {uiLang === 'as' ? 'ঐতিহ্য সাধু আৰু স্মৃতি ৰোমন্থন' : uiLang === 'hi' ? 'पारंपरिक कहानी व आत्मीय स्मरण' : uiLang === 'lus' ? 'Hnam thawnthu ngaihnawm' : 'Cultural Story Reminiscence'}
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {uiLang === 'as' ? 'মৰমৰ লোকগাথা শুনক আৰু স্মৃতি সতেজ কৰক' : uiLang === 'hi' ? 'सुंदर लोककथाएँ सुनें और प्रश्नों के उत्तर दें' : uiLang === 'lus' ? 'Thawnthu ngaithla la zawhna chhang rawh' : 'Listen to beloved cultural folktales and answer questions'}
                    </p>
                  </div>
                </button>

                {/* 3. Routine Recall */}
                <button
                  onClick={() => setActiveCognitiveActivity('routine_recall')}
                  className="p-4 rounded-2xl bg-[#FFF8E7] hover:bg-amber-100/70 border-2 border-amber-300 text-left transition flex items-start gap-3.5 shadow-sm cursor-pointer hover:scale-102"
                >
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center flex-shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-slate-900">
                      {uiLang === 'as' ? 'দৈনন্দিন নিয়ম আৰু সময় সজাগতা' : uiLang === 'hi' ? 'दैनिक दिनचर्या व समय सजगता' : uiLang === 'lus' ? 'Nitin nunphung leh hun' : 'Daily Routine Orientation'}
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {uiLang === 'as' ? 'সময়, আহাৰ আৰু ঔষধৰ নিয়ম চৰ্চা কৰক' : uiLang === 'hi' ? 'भोजन, विश्राम और दवाइयों का सही क्रम' : uiLang === 'lus' ? 'Ei leh in, damdawi ei hun hriat rengna' : 'Practice time sequencing, meals, and medicine habits'}
                    </p>
                  </div>
                </button>

                {/* 4. Object Recognition */}
                <button
                  onClick={() => setActiveCognitiveActivity('object_recognition')}
                  className="p-4 rounded-2xl bg-[#FFF8E7] hover:bg-amber-100/70 border-2 border-amber-300 text-left transition flex items-start gap-3.5 shadow-sm cursor-pointer hover:scale-102"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0">
                    <Search className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-slate-900">
                      {uiLang === 'as' ? 'পৰম্পৰাগত বস্তু চিনাক্তকৰণ' : uiLang === 'hi' ? 'पारंपरिक वस्तु पहचान' : uiLang === 'lus' ? 'Thil hriat hran theihna' : 'Traditional Object Recognition'}
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {uiLang === 'as' ? 'সাংস্কৃতিক সা-সামগ্ৰী আৰু বাচন-বৰ্তন চিনাক্ত কৰক' : uiLang === 'hi' ? 'सांस्कृतिक बर्तन और जानी-पहचानी वस्तुएँ पहचानें' : uiLang === 'lus' ? 'Hmanlai thil leh bungbel hriat theihna' : 'Identify cultural items, traditional crafts & utensils'}
                    </p>
                  </div>
                </button>

                {/* 5. Pattern Sequence */}
                <button
                  onClick={() => setActiveCognitiveActivity('pattern_sequence')}
                  className="p-4 rounded-2xl bg-[#FFF8E7] hover:bg-amber-100/70 border-2 border-amber-300 text-left transition flex items-start gap-3.5 shadow-sm cursor-pointer hover:scale-102 sm:col-span-2"
                >
                  <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center flex-shrink-0">
                    <ListOrdered className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-slate-900">
                      {uiLang === 'as' ? 'সুৰ আৰু ৰঙৰ ক্ৰম স্মৃতি' : uiLang === 'hi' ? 'ध्वनि एवं रंग अनुक्रम स्मृति' : uiLang === 'lus' ? 'Rimawi leh rawng inremdan' : 'Pattern & Sound Memory Sequence'}
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {uiLang === 'as' ? 'সংগীতৰ সুৰ আৰু ৰঙৰ সুন্দৰ ক্ৰম অনুসৰণ কৰক' : uiLang === 'hi' ? 'संगीत की धुन और रंगों के क्रम को याद रखें' : uiLang === 'lus' ? 'Rimawi leh rawng zui tura hriatna' : 'Follow musical notes, colored shapes and rhythmic memory sequences'}
                    </p>
                  </div>
                </button>

              </div>
            )}

            {/* Close / Return Button */}
            <div className="pt-2 flex justify-end">
              <button
                onClick={() => {
                  setShowActivitiesModal(false);
                  setActiveCognitiveActivity(null);
                }}
                className="px-6 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs transition cursor-pointer"
              >
                {ui.closeBtn}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────
          CONFIRMATION MODAL TO RETURN TO CAREGIVER
         ────────────────────────────────────────── */}
      {showExitConfirm && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-[#FFFDF6] rounded-3xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl border-2 border-amber-300">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 mx-auto flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900">{ui.exitModalTitle}</h3>
              <p className="text-xs text-slate-600 mt-1 font-medium">
                {ui.exitModalDesc}
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => setShowExitConfirm(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
              >
                {ui.stayInSessionBtn}
              </button>
              <button
                onClick={() => {
                  setIsMemoryRecallFocus(false);
                  setShowExitConfirm(false);
                  exitPatientSession();
                }}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md transition cursor-pointer"
              >
                {ui.exitToSetupBtn}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
