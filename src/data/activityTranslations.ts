import { SupportedLanguage, CognitiveActivityType } from '../types/sneha';

export interface ActivityCardTranslation {
  title: string;
  desc: string;
  domain: string;
}

export interface ActivityLocalizationPack {
  hub: {
    headerTitle: string;
    headerSubtitle: string;
    recommendedBadge: string;
    whyRecommendedLabel: string;
    voiceWelcome: string;
    cards: Record<CognitiveActivityType, ActivityCardTranslation>;
  };
  photoRecall: {
    title: string;
    observeSpoken: (count: number) => string;
    recallQuestionSpoken: (opt1: string, opt2: string) => string;
    observingBadge: string;
    timeRemaining: string;
    iRememberBtn: string;
    gentleHintBtn: string;
    hintSpoken: string;
    praiseSpoken: (name: string) => string;
    tryAgainSpoken: string;
    touchPrompt: string;
  };
  storyRecall: {
    title: string;
    readAloudBtn: string;
    readySpoken: string;
    praiseSpoken: (ans: string) => string;
    tryAgainSpoken: string;
    gentleCluePrefix: string;
  };
  routineRecall: {
    title: string;
    questionSpoken: (activity: string, opt1: string, opt2: string) => string;
    clueSpoken: (time: string, activity: string) => string;
    praiseSpoken: (time: string, activity: string) => string;
    tryAgainSpoken: string;
    gentleClueBtn: string;
  };
  objectRecognition: {
    title: string;
    questionSpoken: string;
    cluePrefix: string;
    praiseSpoken: (name: string) => string;
    tryAgainSpoken: string;
  };
  patternSequence: {
    title: string;
    questionSpoken: string;
    cluePrefix: string;
    praiseSpoken: (missing: string) => string;
    tryAgainSpoken: string;
  };
}

export const ACTIVITY_TRANSLATIONS: Partial<Record<SupportedLanguage, ActivityLocalizationPack>> = {
  // ───────────────────────────────────────────
  // ASSAMESE (অসমীয়া)
  // ───────────────────────────────────────────
  as: {
    hub: {
      headerTitle: "আজিৰ মনৰ খেল",
      headerSubtitle: "মৰমৰ স্মৃতি আৰু মনৰ সতেজতা • কোনো নম্বৰ বা পৰীক্ষা নাই • কওক বা টিপক",
      recommendedBadge: "আজিৰ বাবে বাছনি কৰা হৈছে",
      whyRecommendedLabel: "কিয় এই খেল বাছনি কৰা হ’ল:",
      voiceWelcome: "আজিৰ মনৰ খেললৈ স্বাগতম! ফটো মনত পেলোৱা, সাংস্কৃতিক সাধু, দৈনন্দিন নিয়ম, চিনাকি বস্তু, বা সৰল আৰ্হি বাছি লওক।",
      cards: {
        photo_recall: {
          title: "ফটো স্মৃতি",
          desc: "পৰিয়ালৰ আৰু আপোন ঠাইৰ ফটো চাওক আৰু মনত পেলাওক।",
          domain: "দৃষ্টি আৰু স্মৃতি"
        },
        story_recall: {
          title: "সাংস্কৃতিক সাধু",
          desc: "বিহু, চাহ বাগান আৰু পুৰণি দিনৰ ভাল লগা সাধু শুনক।",
          domain: "সাধু আৰু কাহিনী স্মৃতি"
        },
        routine_recall: {
          title: "দৈনিক নিয়ম",
          desc: "পুৱাৰ চাহ, ফুলনিৰ খোজ আৰু দৈনিক অভ্যাস মনত পেলাওক।",
          domain: "দৈনন্দিন অভ্যাস স্মৃতি"
        },
        object_recognition: {
          title: "চিনাকি বস্তু",
          desc: "ঘৰুৱা চিনাকি বস্তু যেনে চাহ কাপ, চশমা, আৰু ছাতি চিনাক্ত কৰক।",
          domain: "বস্তু চিনাক্তকৰণ"
        },
        pattern_sequence: {
          title: "সৰল আৰ্হি",
          desc: "সংখ্যা আৰু প্ৰকৃতিৰ সৰল ক্ৰম মিলাই মনটো সতেজ ৰাখক।",
          domain: "ক্ৰমিক চিন্তা"
        }
      }
    },
    photoRecall: {
      title: "ফটো স্মৃতি খেল",
      observeSpoken: (count) => `এইখন ফটো ভালদৰে মন দি চাওক। ইয়াত কাক দেখিছে মনত পেলাওক।`,
      recallQuestionSpoken: (opt1, opt2) => `আপুনি ফটোত কাক দেখিছিল? আপুনি মুখেৰেও কব পাৰে বা বুটামত টিপক।`,
      observingBadge: "মন দি চাওক",
      timeRemaining: "সময় বাকী আছে",
      iRememberBtn: "মই মনত পেলালোঁ, আগবাঢ়ক",
      gentleHintBtn: "সহজ সংকেত",
      hintSpoken: "সহজ সংকেত: আপোনাক বহুত মৰম কৰা আপোনজনৰ কথা ভাবক।",
      praiseSpoken: (name) => `বৰ ধুনীয়া! আপোনাৰ স্মৃতি বৰ সতেজ!`,
      tryAgainSpoken: "একো কথা নাই, শান্তভাৱে ভাবি পুনৰ এবাৰ চেষ্টা কৰক।",
      touchPrompt: "মুখেৰে কওক বা তলত টিপক"
    },
    storyRecall: {
      title: "সাংস্কৃতিক সাধু",
      readAloudBtn: "সাধুটো স্পষ্টকৈ পঢ়ি শুনক",
      readySpoken: "আমাৰ সাধুটোৰ বিষয়ে এটা সহজ প্ৰশ্ন কৰিমনে? 'সাজু' বুলি কওক বা তলত টিপক।",
      praiseSpoken: (ans) => `বৰ ধুনীয়া! আপোনাৰ মনত বৰ ধুনীয়াকৈ আছে!`,
      tryAgainSpoken: "একো কথা নাই, সাধুটো পুনৰ এবাৰ মনত পেলাওক।",
      gentleCluePrefix: "সহজ সংকেত:"
    },
    routineRecall: {
      title: "দৈনিক নিয়ম আৰু অভ্যাস",
      questionSpoken: (act, opt1, opt2) => `ইয়াৰ পিছত আপুনি সাধাৰণতে কি কৰে? মুখেৰে কওক বা বুটামত টিপক।`,
      clueSpoken: (time, act) => `সহজ সংকেত: সেই সময়ত আপুনি কি কৰে ভাবক।`,
      praiseSpoken: (time, act) => `বৰ ধুনীয়া! আপোনাৰ সময় আৰু অভ্যাস একেবাৰে সঠিক!`,
      tryAgainSpoken: "একো কথা নাই, আপোনাৰ শান্ত দিনটোৰ কথা ভাবি আকৌ চেষ্টা কৰক।",
      gentleClueBtn: "সহজ সংকেত"
    },
    objectRecognition: {
      title: "চিনাকি বস্তুৰ নাম",
      questionSpoken: "এই চিনাকি বস্তুটো কি হয় বাৰু? কওকচোন বা বুটামত টিপক।",
      cluePrefix: "সহজ সংকেত:",
      praiseSpoken: (name) => `বৰ ধুনীয়া! এয়া সঁচাকৈয়ে ${name}!`,
      tryAgainSpoken: "একো কথা নাই, বস্তুটোৰ আকৃতি মন দি চাওক আৰু আকৌ কওক।"
    },
    patternSequence: {
      title: "সৰল আৰ্হি আৰু ক্ৰম",
      questionSpoken: "এই ধুনীয়া আৰ্হিটোত ইয়াৰ পিছত কি আহিব? কওক বা টিপক।",
      cluePrefix: "সহজ সংকেত:",
      praiseSpoken: (missing) => `বৰ ধুনীয়া! আৰ্হিটো সম্পূৰ্ণ হ’ল!`,
      tryAgainSpoken: "একো কথা নাই, ক্ৰমটো ধীৰে ধীৰে চাই আকৌ এবাৰ চেষ্টা কৰক।"
    }
  },

  // ───────────────────────────────────────────
  // HINDI (हिंदी)
  // ───────────────────────────────────────────
  hi: {
    hub: {
      headerTitle: "आज की मनपसंद गतिविधियां",
      headerSubtitle: "प्यारी यादें और मानसिक ताजगी • कोई परीक्षा या ग्रेड नहीं • बोलें या बटन दबाएं",
      recommendedBadge: "आज के लिए अनुशंसित",
      whyRecommendedLabel: "यह गतिविधि क्यों चुनी गई:",
      voiceWelcome: "आज की गतिविधियों में आपका स्वागत है! फोटो स्मरण, सांस्कृतिक कहानियाँ, दैनिक दिनचर्या, जानी-पहचानी वस्तुएं, या सरल पैटर्न चुनिए।",
      cards: {
        photo_recall: {
          title: "तस्वीरों की यादें",
          desc: "परिवार और पसंदीदा जगहों की तस्वीरें प्यार से देखिए और याद कीजिए।",
          domain: "दृश्य स्मृति"
        },
        story_recall: {
          title: "सांस्कृतिक कथाएं",
          desc: "त्योहारों, चाय के बागानों और पुरानी मीठी यादों की कहानियां सुनिए।",
          domain: "कथा स्मरण"
        },
        routine_recall: {
          title: "दैनिक दिनचर्या",
          desc: "सुबह की चाय, सैर और दैनिक आदतों को आराम से याद कीजिए।",
          domain: "दिनचर्या स्मरण"
        },
        object_recognition: {
          title: "जानी-पहचानी वस्तुएं",
          desc: "चाय के कप, चश्मे और छतरी जैसी जानी-पहचानी चीजों को पहचानिए।",
          domain: "वस्तु पहचान"
        },
        pattern_sequence: {
          title: "सरल पैटर्न",
          desc: "संख्याओं और प्रकृति के सरल चक्रों को प्यार से मिलाइए।",
          domain: "क्रमबद्ध सोच"
        }
      }
    },
    photoRecall: {
      title: "फोटो स्मरण गतिविधि",
      observeSpoken: (count) => `इन तस्वीरों को प्यार से और ध्यान से देखिए। याद रखिए कि आपने किसे देखा।`,
      recallQuestionSpoken: (opt1, opt2) => `आपने तस्वीर में किसे देखा था? बोलकर बताइए या बटन पर छूकर चुनिए।`,
      observingBadge: "ध्यान से देखिए",
      timeRemaining: "समय शेष",
      iRememberBtn: "मुझे याद है, आगे बढ़ें",
      gentleHintBtn: "सरल संकेत",
      hintSpoken: "सरल संकेत: जो आपसे बहुत प्यार करते हैं उनके बारे में सोचिए।",
      praiseSpoken: (name) => `बहुत बढ़िया! आपकी याददाश्त बहुत सुंदर है!`,
      tryAgainSpoken: "कोई बात नहीं, आराम से सोचिए और एक बार फिर कोशिश कीजिए।",
      touchPrompt: "बोलकर बताएं या नीचे दिए बटन दबाएं"
    },
    storyRecall: {
      title: "सांस्कृतिक कथा स्मरण",
      readAloudBtn: "कहानी को बोलकर सुनें",
      readySpoken: "क्या आप कहानी के बारे में एक सरल सवाल का जवाब देंगे? 'तैयार' बोलिए या नीचे छुएं।",
      praiseSpoken: (ans) => `बहुत बढ़िया! आपको बहुत अच्छी तरह याद है!`,
      tryAgainSpoken: "कोई बात नहीं, कहानी को फिर से आराम से सोचिए।",
      gentleCluePrefix: "सरल संकेत:"
    },
    routineRecall: {
      title: "दैनिक दिनचर्या स्मरण",
      questionSpoken: (act, opt1, opt2) => `इसके बाद आप आमतौर पर क्या करते हैं? बोलकर बताइए या बटन दबाइए।`,
      clueSpoken: (time, act) => `सरल संकेत: उस समय आप जो शांति से करते हैं उसे याद कीजिए।`,
      praiseSpoken: (time, act) => `बहुत बढ़िया! आपकी दिनचर्या की आदत बिल्कुल सही याद रही!`,
      tryAgainSpoken: "कोई बात नहीं, अपनी दिनचर्या के बारे में सोचकर फिर से प्रयास कीजिए।",
      gentleClueBtn: "सरल संकेत"
    },
    objectRecognition: {
      title: "जानी-पहचानी वस्तुएं",
      questionSpoken: "यह जानी-पहचानी वस्तु कौन सी है? बोलकर बताइए या बटन दबाइए।",
      cluePrefix: "सरल संकेत:",
      praiseSpoken: (name) => `बहुत बढ़िया! यह सच में ${name} ही है!`,
      tryAgainSpoken: "कोई बात नहीं, वस्तु के आकार को ध्यान से देखिए और दोबारा बताइए।"
    },
    patternSequence: {
      title: "सरल पैटर्न और क्रम",
      questionSpoken: "इस क्रम में आगे क्या आएगा? बोलकर बताइए या बटन दबाइए।",
      cluePrefix: "सरल संकेत:",
      praiseSpoken: (missing) => `बहुत बढ़िया! पैटर्न पूरा हो गया!`,
      tryAgainSpoken: "कोई बात नहीं, क्रम को ध्यान से देखकर फिर से कोशिश कीजिए।"
    }
  },

  // ───────────────────────────────────────────
  // MIZO (Mizoram)
  // ───────────────────────────────────────────
  lus: {
    hub: {
      headerTitle: "Vawiin Rilru Chakna Hnathawh",
      headerSubtitle: "Hriatna tiharhtu leh hahdamna • Test leh exam a ni lo • Sawi rawh emaw hmet rawh",
      recommendedBadge: "Vawiin atan thlan bik",
      whyRecommendedLabel: "He intihhlimna thlan a nih chhan:",
      voiceWelcome: "Vawiin rilru tiharhtu intihhlimnaah ka lo lawm a che! Thlalak hriat rengna, hnam thawnthu, nitin nunphung, thil hriat lar, emaw inchhawn dan thlang rawh le.",
      cards: {
        photo_recall: {
          title: "Thlalak Hriatrengna",
          desc: "Chhungkua leh hmun ngainatawm tak thlalakte en la, hriat reng tum rawh le.",
          domain: "Hmuh theih hriatrengna"
        },
        story_recall: {
          title: "Hnam Thawnthu",
          desc: "Kut leh thingpui huan chanchin thawnthu ngaihnawm takte ngaithla rawh le.",
          domain: "Thawnthu hriatrengna"
        },
        routine_recall: {
          title: "Nitin Nunphung",
          desc: "Zing thingpui in, lenchhuah leh hahchawlh hun ngaihtuah let rawh le.",
          domain: "Nitin chinphung"
        },
        object_recognition: {
          title: "Thil Hriatlar",
          desc: "In chhunga thil hman lar: no, tarmit leh nihliamte hming sawi rawh le.",
          domain: "Thil hming hriatna"
        },
        pattern_sequence: {
          title: "Inchhawn Dan",
          desc: "Number leh thil inchhawn dan awlsam te te remkhawm rawh le.",
          domain: "Ngaihtuahna remchang"
        }
      }
    },
    photoRecall: {
      title: "Thlalak Hriatrengna",
      observeSpoken: (count) => `Heng thlalakte hi uluk takin lo en rawh le. Tu nge i hmuh tih kha lo chhinchhiah tlat rawh aw.`,
      recallQuestionSpoken: (opt1, opt2) => `Thlalakah khan tu nge i hmuh le? I aw-in sawi la emaw button hi hmet rawh.`,
      observingBadge: "Uluk takin en rawh",
      timeRemaining: "Hun la awm",
      iRememberBtn: "Ka hria e, kal zel ang",
      gentleHintBtn: "Hriattirna",
      hintSpoken: "Hriat awlsam nan: Nangmah hmangaih em em tu che ngaihtuah rawh le.",
      praiseSpoken: (name) => `A va tha em! I hriatna a la tha hle mai!`,
      tryAgainSpoken: "A pawi reng reng lo, hahdam deuhvin ngaihtuah la han tum leh chhin teh le.",
      touchPrompt: "I aw-in sawi la emaw button hmet rawh"
    },
    storyRecall: {
      title: "Hnam Thawnthu",
      readAloudBtn: "Thawnthu chhiar ri rawh",
      readySpoken: "Thawnthu chungchang zawhna awlsam te chhan i duh em? 'Ka inpeih' ti rawh le.",
      praiseSpoken: (ans) => `A va tha em! I hre reng a ni maw, a lawmawm hle mai!`,
      tryAgainSpoken: "A pawi lo, thawnthu kha han ngaihtuah let leh teh le.",
      gentleCluePrefix: "Hriattirna:"
    },
    routineRecall: {
      title: "Nitin Nunphung",
      questionSpoken: (act, opt1, opt2) => `Hemi hnuah hian eng nge i tih tlangpui thin le? Sawi la emaw hmet rawh.`,
      clueSpoken: (time, act) => `Hriattirna: Chumi hun velah chuan eng nge i tih thin ngaihtuah rawh.`,
      praiseSpoken: (time, act) => `A va dik em! I nitin nunphung i hrechiang hle mai!`,
      tryAgainSpoken: "A pawi reng reng lo, hahdam takin ngaihtuah la tum leh chhin teh.",
      gentleClueBtn: "Hriattirna"
    },
    objectRecognition: {
      title: "Thil Hriatlar Naming",
      questionSpoken: "He thil hi eng nge a nih le? I aw-in sawi la emaw hmet rawh.",
      cluePrefix: "Hriattirna:",
      praiseSpoken: (name) => `A va dik em! He thil hi ${name} a ni ngei e!`,
      tryAgainSpoken: "A pawi lo, a pianhmang hi uluk deuhvin en la sawi leh chhin teh."
    },
    patternSequence: {
      title: "Inchhawn Dan Awlsam",
      questionSpoken: "A dawtah eng nge lo thleng ang le? Sawi la emaw hmet rawh.",
      cluePrefix: "Hriattirna:",
      praiseSpoken: (missing) => `A va tha em! I rem dik chiah e!`,
      tryAgainSpoken: "A pawi lo, a dawt te hi uluk takin en la tum leh rawh le."
    }
  },

  // ───────────────────────────────────────────
  // ENGLISH (Default & Fallback)
  // ───────────────────────────────────────────
  en: {
    hub: {
      headerTitle: "Today's Friendly Mind Activities",
      headerSubtitle: "Gentle memory & orientation exercises • No grades or tests • Speak or tap",
      recommendedBadge: "Recommended for Today",
      whyRecommendedLabel: "Why was this activity selected:",
      voiceWelcome: "Welcome to Today's Activities! Choose Photo Memory, Cultural Stories, Daily Rhythm, Everyday Objects, or Gentle Patterns.",
      cards: {
        photo_recall: {
          title: "Photo Memory",
          desc: "Look at warm family pictures, let them rest, and remember who was smiling.",
          domain: "Visual Memory"
        },
        story_recall: {
          title: "Cultural Stories",
          desc: "Listen to a short nostalgic tale of festivals, tea gardens, and harvest joys.",
          domain: "Narrative Recall"
        },
        routine_recall: {
          title: "Daily Rhythm",
          desc: "Reflect on peaceful daily habits: morning tea, garden walks, and rest.",
          domain: "Daily Routine Recall"
        },
        object_recognition: {
          title: "Everyday Objects",
          desc: "Recognize familiar household treasures like tea cups, spectacles, and umbrellas.",
          domain: "Object Naming"
        },
        pattern_sequence: {
          title: "Gentle Patterns",
          desc: "Connect simple sequences of numbers, nature cycles, and calming rhythms.",
          domain: "Pattern & Sequence"
        }
      }
    },
    photoRecall: {
      title: "Photo Memory Exercise",
      observeSpoken: (count) => `Take a warm look at these pictures. Remember who you see.`,
      recallQuestionSpoken: (opt1, opt2) => `Which picture did you see? Speak your answer or tap a button.`,
      observingBadge: "Observe Warmly",
      timeRemaining: "Observation Time Remaining",
      iRememberBtn: "I Remember, Let's Continue",
      gentleHintBtn: "Gentle Clue",
      hintSpoken: "Here is a gentle hint: Think about someone who loves you dearly.",
      praiseSpoken: (name) => `Very good! Wonderful memory!`,
      tryAgainSpoken: "That's okay, take your time and let's try once more.",
      touchPrompt: "Speak your answer aloud or tap any button below"
    },
    storyRecall: {
      title: "Cultural Story Recall",
      readAloudBtn: "Listen to Story Aloud",
      readySpoken: "Would you like to try a simple question about our story? Say 'Ready' or tap below.",
      praiseSpoken: (ans) => `Very good! ${ans} is so wonderfully remembered!`,
      tryAgainSpoken: "That's okay, let's think about the story again.",
      gentleCluePrefix: "Gentle clue:"
    },
    routineRecall: {
      title: "Daily Habit Sequence",
      questionSpoken: (act, opt1, opt2) => `What do you usually enjoy after ${act}? You can speak your answer or tap a button.`,
      clueSpoken: (time, act) => `Gentle clue: Think about around ${time}. It is time for ${act}.`,
      praiseSpoken: (time, act) => `Very good! Right around ${time}, you enjoy ${act}!`,
      tryAgainSpoken: "That's okay, let's think about your usual peaceful day and try once more.",
      gentleClueBtn: "Gentle Clue"
    },
    objectRecognition: {
      title: "Everyday Object Naming",
      questionSpoken: "What familiar item is this? Speak your answer or tap any button.",
      cluePrefix: "Gentle clue:",
      praiseSpoken: (name) => `Very good! That is indeed the ${name}!`,
      tryAgainSpoken: "That's okay, take a close look at the shape and try once more."
    },
    patternSequence: {
      title: "Gentle Sequence Pattern",
      questionSpoken: "What comes next in this gentle pattern? Speak your answer or tap a button.",
      cluePrefix: "Gentle clue:",
      praiseSpoken: (missing) => `Very good! ${missing} completes the pattern beautifully!`,
      tryAgainSpoken: "That's okay, let's see the sequence step by step and try once more."
    }
  }
};

// Fallback helper to safely get strings for any language
export function getActivityTranslations(lang: SupportedLanguage): ActivityLocalizationPack {
  return ACTIVITY_TRANSLATIONS[lang] || ACTIVITY_TRANSLATIONS.en!;
}
