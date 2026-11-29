import { SupportedLanguage } from '../types/sneha';

export interface PatientUIStrings {
  greeting: (honorific: string) => string;
  stage1Badge: string;
  stage2Badge: string;
  stage3Badge: string;
  completedBadge: string;
  lovingCareSetBy: (caregiverName: string) => string;
  activitiesBtn: string;
  caregiverBtn: string;
  languageBtn: string;
  stage1ChatTitle: (cur: number, total: number) => string;
  questionNumberBadge: (cur: number, total: number) => string;
  repeatBtn: string;
  needHintBtn: string;
  hideHintBtn: string;
  hintTitle: string;
  listenToHintBtn: string;
  hintSpokenCue: string;
  heardVoice: string;
  listeningLive: string;
  captured: string;
  listeningPrompt: string;
  snehaResponseTitle: string;
  sampleAnswerPrompt: string;
  nextQuestionBtn: (next?: number, total?: number) => string;
  proceedToStage2Btn: string;
  stage2Title: string;
  focusModeActive: string;
  proceedToStage3Btn: string;
  stage3Title: string;
  storyTimeBadge: string;
  listenStoryBtn: string;
  readingStoryToYou: string;
  reflectionQuestionTitle: string;
  completeCareSessionBtn: string;
  congratulations: (honorific: string) => string;
  sessionCompletedTitle: string;
  sessionCompletedSubtitle: string;
  vitalityScore: string;
  accuracyScore: string;
  domainStimulated: string;
  returnToSetupBtn: string;
  restartSessionBtn: string;
  micTapToRespond: string;
  micListening: string;
  micSpeaking: string;
  micTapToTalk: string;
  micSuggestionHint: string;
  exitModalTitle: string;
  exitModalDesc: string;
  stayInSessionBtn: string;
  exitToSetupBtn: string;
  activitiesModalTitle: string;
  activitiesModalSubtitle: string;
  closeBtn: string;
  tryAnotherPictureBtn: string;
  part1Badge: string;
  part2Badge: string;
  part3Badge: string;
  part1Desc: string;
  part2Desc: string;
  part3Desc: string;
  startAnotherSessionBtn: string;
  returnToCaregiverBtn: string;
  quickVoiceChipsQ1: string[];
  quickVoiceChipsQ2: string[];
  quickVoiceChipsQ3: string[];
  quickVoiceChipsStage2: string[];
  quickVoiceChipsStage3: string[];
}

export const PATIENT_UI_TRANSLATIONS: Record<string, PatientUIStrings> = {
  as: {
    greeting: (honorific) => `নমস্কাৰ, ${honorific}!`,
    stage1Badge: '১ম পৰ্যায় • বাৰ্তালাপ (১/৩)',
    stage2Badge: '২য় পৰ্যায় • ছবি স্মৃতি',
    stage3Badge: '৩য় পৰ্যায় • ঐতিহ্য সাধু',
    completedBadge: 'সম্পূৰ্ণ হ’ল',
    lovingCareSetBy: (caregiver) => `মৰমৰ যত্ন সজাইছে: ${caregiver}`,
    activitiesBtn: 'কাৰ্য্য আৰু খেল',
    caregiverBtn: 'যত্নকাৰী',
    languageBtn: 'ভাষা',
    stage1ChatTitle: (cur, total) => `১ম পৰ্যায় • বাৰ্তালাপৰ প্ৰশ্ন ${cur} / ${total}`,
    questionNumberBadge: (cur, total) => `প্ৰশ্ন ${cur}/${total}`,
    repeatBtn: 'পুনৰ শুনক',
    needHintBtn: '💡 সংকেত লাগে?',
    hideHintBtn: 'সংকেত লুকুৱাওক',
    hintTitle: 'স্নেহাৰ সহজ সংকেত:',
    listenToHintBtn: 'সংকেত শুনক',
    hintSpokenCue: 'ধীৰে-সুস্থে নিজৰ সুবিধা মতে উত্তৰ দিয়ক',
    heardVoice: 'আপোনাৰ কথা শুনিলোঁ:',
    listeningLive: 'শুনি আছোঁ...',
    captured: 'ধৰা পৰিল',
    listeningPrompt: 'মাইক্ৰ’ফোনত স্পষ্টকৈ কওক...',
    snehaResponseTitle: 'আপোনালৈ স্নেহাৰ সঁহাৰি:',
    sampleAnswerPrompt: '💡 মুখেৰে কওক বা তলৰ যিকোনো উত্তৰত টিপক:',
    nextQuestionBtn: () => 'পৰৱৰ্তী প্ৰশ্ন →',
    proceedToStage2Btn: '২য় পৰ্যায়লৈ আগবাঢ়ক: ছবি স্মৃতি →',
    stage2Title: '২য় পৰ্যায় • সাংস্কৃতিক ছবি স্মৃতি পৰীক্ষা',
    focusModeActive: 'মনোযোগ মোড সক্ৰিয়',
    proceedToStage3Btn: '৩য় পৰ্যায়লৈ আগবাঢ়ক: ঐতিহ্যৰ সাধু →',
    stage3Title: '৩য় পৰ্যায় • সাংস্কৃতিক সাধু আৰু স্মৃতি চৰ্চা',
    storyTimeBadge: 'সাধুৰ সময়',
    listenStoryBtn: 'সাধু শুনক',
    readingStoryToYou: 'সাধু পঢ়ি থকা হৈছে...',
    reflectionQuestionTitle: 'প্ৰশ্ন আৰু স্মৃতি ৰোমন্থন:',
    completeCareSessionBtn: 'আজিৰ যত্ন সত্ৰ সমাপ্ত কৰক →',
    congratulations: (honorific) => `অভিনন্দন, ${honorific}!`,
    sessionCompletedTitle: 'আজিৰ যত্ন সত্ৰ সফলতাৰে সম্পূৰ্ণ হ’ল',
    sessionCompletedSubtitle: 'আপুনি আজি অতি সুন্দৰভাৱে স্মৃতি চৰ্চা কৰিলে। স্নেহ সদায় আপোনাৰ সৈতে আছে!',
    vitalityScore: 'জ্ঞানমূলক সক্ৰিয়তা',
    accuracyScore: 'শুদ্ধতাৰ নম্বৰ',
    domainStimulated: 'অনুশীলন হোৱা ক্ষেত্ৰ',
    returnToSetupBtn: 'মূল চেটআপলৈ উভতি যাওক',
    restartSessionBtn: 'সত্ৰ পুনৰ আৰম্ভ কৰক',
    micTapToRespond: 'উত্তৰ দিবলৈ মাজৰ মাইকত টিপক',
    micListening: 'শুনি আছোঁ... স্পষ্টকৈ কওক',
    micSpeaking: 'স্নেহই কথা কৈ আছে...',
    micTapToTalk: 'স্নেহৰ লগত কথা পাতিবলৈ টিপক',
    micSuggestionHint: 'মুখেৰে কওক বা ওপৰৰ যিকোনো উত্তৰ বাছক',
    exitModalTitle: 'সত্ৰৰ পৰা ওলাই যাবনে?',
    exitModalDesc: 'আপুনি নিশ্চিতনে? যত্নকাৰী প্ৰাথমিক চেটআপ পৃষ্ঠা খোল খাব।',
    stayInSessionBtn: 'সত্ৰত থাকক',
    exitToSetupBtn: 'চেটআপলৈ উভতি যাওক',
    activitiesModalTitle: 'মানসিক খেল আৰু অনুশীলন কেন্দ্ৰ',
    activitiesModalSubtitle: 'স্মৃতি আৰু চিন্তাশক্তি সতেজ ৰাখিবলৈ এটি খেল বাছক:',
    closeBtn: 'বন্ধ কৰক',
    tryAnotherPictureBtn: 'আন এখন ছবি চাওক 🔄',
    part1Badge: '১ম ভাগ: বাৰ্তালাপ ৩টা প্ৰশ্ন',
    part2Badge: '২য় ভাগ: ছবি স্মৃতি',
    part3Badge: '৩য় ভাগ: ঐতিহ্য সাধু',
    part1Desc: 'কণ্ঠস্বৰ সঁহাৰি পৰীক্ষিত',
    part2Desc: 'দৃষ্টি স্মৃতি পৰীক্ষিত',
    part3Desc: 'স্মৃতি সাধু সম্পন্ন',
    startAnotherSessionBtn: 'নতুন সত্ৰ আৰম্ভ কৰক',
    returnToCaregiverBtn: 'যত্নকাৰীলৈ উভতি যাওক',
    quickVoiceChipsQ1: ['☕ পুৱাৰ গৰম গাখীৰ চাহ', '☀️ আজি বৰ সুন্দৰ ৰ’দালি পুৱা', '🍵 ৰঙা চাহ আৰু বতাহ'],
    quickVoiceChipsQ2: ['🥁 পৰিয়ালৰ সৈতে ৰঙালী বিহু', '🪔 দীপাৱলীৰ চাকি আৰু মিঠাই', '💃 বিহু নাচ আৰু পিঠা-পনা'],
    quickVoiceChipsQ3: ['🌊 পৱিত্ৰ ব্ৰহ্মপুত্ৰৰ শান্ত ঘাট', '🏞️ সেউজীয়া চাহ বাগিচা আৰু গাঁও', '🌅 নদীৰ পাৰৰ আবেলি'],
    quickVoiceChipsStage2: ['☕ পুৱাৰ গৰম চাহৰ কাপ আৰু কেটলী', '🥁 বিহুৰ পৰম্পৰাগত ঢোল', '🛶 নদীৰ শান্ত ঘাট আৰু নাও'],
    quickVoiceChipsStage3: ['❤️ পৰিয়াল আৰু আপোন মানুহৰ আনন্দ', '🌾 প্ৰকৃতি আৰু উৎসৱৰ মিলন', '🌟 চিৰসেউজ পুৰণি স্মৃতি']
  },

  hi: {
    greeting: (honorific) => `नमस्ते, ${honorific}!`,
    stage1Badge: 'चरण 1 • बातचीत (1/3)',
    stage2Badge: 'चरण 2 • चित्र स्मरण',
    stage3Badge: 'चरण 3 • पारंपरिक कहानी',
    completedBadge: 'पूर्ण हुआ',
    lovingCareSetBy: (caregiver) => `स्नेहपूर्ण देखभाल: ${caregiver}`,
    activitiesBtn: 'गतिविधियाँ',
    caregiverBtn: 'देखभालकर्ता',
    languageBtn: 'भाषा',
    stage1ChatTitle: (cur, total) => `चरण 1 • संवाद प्रश्न ${cur} / ${total}`,
    questionNumberBadge: (cur, total) => `प्रश्न ${cur}/${total}`,
    repeatBtn: 'दोहराएँ',
    needHintBtn: '💡 संकेत चाहिए?',
    hideHintBtn: 'संकेत छुपाएँ',
    hintTitle: 'स्नेहा का सरल संकेत:',
    listenToHintBtn: 'संकेत सुनें',
    hintSpokenCue: 'अपनी सुविधानुसार आराम से जवाब दें',
    heardVoice: 'आपकी आवाज़ सुनी:',
    listeningLive: 'सुन रहे हैं...',
    captured: 'पहचाना गया',
    listeningPrompt: 'माइक में स्पष्ट बोलें...',
    snehaResponseTitle: 'स्नेहा का आपको जवाब:',
    sampleAnswerPrompt: '💡 बोलकर बताएं या नीचे दिए गए विकल्प को चुनें:',
    nextQuestionBtn: () => 'अगला प्रश्न →',
    proceedToStage2Btn: 'चरण 2 पर आगे बढ़ें: चित्र स्मरण →',
    stage2Title: 'चरण 2 • सांस्कृतिक चित्र स्मरण परीक्षण',
    focusModeActive: 'एकाग्रता मोड सक्रिय',
    proceedToStage3Btn: 'चरण 3 पर आगे बढ़ें: पारंपरिक कहानी →',
    stage3Title: 'चरण 3 • सांस्कृतिक कहानी व आत्मीय स्मरण',
    storyTimeBadge: 'कहानी का समय',
    listenStoryBtn: 'कहानी सुनें',
    readingStoryToYou: 'कहानी सुनाई जा रही है...',
    reflectionQuestionTitle: 'विचारणीय प्रश्न व स्मरण:',
    completeCareSessionBtn: 'आज का सत्र संपन्न करें →',
    congratulations: (honorific) => `बहुत बधाई, ${honorific}!`,
    sessionCompletedTitle: 'आज का सत्र सफलतापूर्वक पूरा हुआ',
    sessionCompletedSubtitle: 'आपने आज बहुत ही सुंदरता से अपने मन और स्मृति का अभ्यास किया। स्नेहा सदैव आपके साथ है!',
    vitalityScore: 'संज्ञानात्मक सक्रियता',
    accuracyScore: 'सटीकता स्कोर',
    domainStimulated: 'सक्रिय क्षेत्र',
    returnToSetupBtn: 'मुख्य सेटअप पर लौटें',
    restartSessionBtn: 'सत्र पुनः आरंभ करें',
    micTapToRespond: 'उत्तर देने के लिए बीच वाला माइक दबाएँ',
    micListening: 'सुन रहे हैं... स्पष्ट बोलें',
    micSpeaking: 'स्नेहा आपसे बात कर रही है...',
    micTapToTalk: 'स्नेहा से बात करने के लिए टैप करें',
    micSuggestionHint: 'बोलकर बताएं या ऊपर दिए गए विकल्प को चुनें',
    exitModalTitle: 'सत्र से बाहर निकलें?',
    exitModalDesc: 'क्या आप सत्र समाप्त करना चाहते हैं? देखभालकर्ता का सेटअप पृष्ठ खुलेगा।',
    stayInSessionBtn: 'सत्र में रहें',
    exitToSetupBtn: 'सेटअप पर जाएँ',
    activitiesModalTitle: 'मानसिक खेल एवं अभ्यास केंद्र',
    activitiesModalSubtitle: 'स्मृति व मस्तिष्क को सक्रिय रखने के लिए एक गतिविधि चुनें:',
    closeBtn: 'बंद करें',
    tryAnotherPictureBtn: 'दूसरा चित्र देखें 🔄',
    part1Badge: 'भाग 1: संवाद 3 प्रश्न',
    part2Badge: 'भाग 2: चित्र स्मरण',
    part3Badge: 'भाग 3: कहानी स्मरण',
    part1Desc: 'वाणी प्रतिक्रिया जाँची गई',
    part2Desc: 'स्मृति चित्र पहचाना गया',
    part3Desc: 'कहानी चिंतन पूर्ण हुआ',
    startAnotherSessionBtn: 'नया सत्र आरंभ करें',
    returnToCaregiverBtn: 'देखभालकर्ता पर लौटें',
    quickVoiceChipsQ1: ['☕ सुबह की अदरक वाली ताज़ा चाय', '☀️ आज का मौसम बहुत सुहाना है', '🍵 गरमा-गरम मीठी चाय'],
    quickVoiceChipsQ2: ['🥁 परिवार के संग दीवाली और पर्व', '🪔 दीयों की रोशनी और मिठाइयाँ', '💃 होली के रंग और पारिवारिक मिलन'],
    quickVoiceChipsQ3: ['🌊 पवित्र गंगा जी का शांत किनारा', '🏞️ गाँव के हरे-भरे खेत व बाग', '🌅 पावन घाट पर शाम की आरती'],
    quickVoiceChipsStage2: ['☕ गरम चाय की प्याली और केतली', '🥁 त्योहारों में बजने वाला पारंपरिक ढोलक', '🛶 पावन नदी और सुंदर नाव'],
    quickVoiceChipsStage3: ['❤️ अपनों का प्यार और आत्मीयता', '🌾 परिवार के संग बीता मधुर समय', '🌟 पुरानी सुखद यादें']
  },

  lus: {
    greeting: (honorific) => `Chibai, ${honorific}!`,
    stage1Badge: 'Stage 1 • Inbiakna (1/3)',
    stage2Badge: 'Stage 2 • Thlalak hriatna',
    stage3Badge: 'Stage 3 • Thawnthu',
    completedBadge: 'Zohlim',
    lovingCareSetBy: (caregiver) => `Enkawltu: ${caregiver}`,
    activitiesBtn: 'Chite',
    caregiverBtn: 'Enkawltu',
    languageBtn: 'Tawng',
    stage1ChatTitle: (cur, total) => `Stage 1 • Tawngka Inbiakna ${cur} / ${total}`,
    questionNumberBadge: (cur, total) => `Zawhna ${cur}/${total}`,
    repeatBtn: 'Sawi nawn',
    needHintBtn: '💡 Hint i duh em?',
    hideHintBtn: 'Hint thup rawh',
    hintTitle: 'SNEHA tanpuina:',
    listenToHintBtn: 'Ngaihthlak',
    hintSpokenCue: 'Hmanhmawh lovin i duhangin sawi rawh',
    heardVoice: 'I aw hriat a ni:',
    listeningLive: 'Ngaithla mek...',
    captured: 'Hriat chian a ni',
    listeningPrompt: 'Microphone-ah fiah takin sawi rawh...',
    snehaResponseTitle: 'SNEHA chhanna che:',
    sampleAnswerPrompt: '💡 Sawi rawh le emaw a hnuaia mi hi hmet rawh:',
    nextQuestionBtn: () => 'Zawhna dawt leh →',
    proceedToStage2Btn: 'Stage 2-ah kal rawh: Thlalak hriatna →',
    stage2Title: 'Stage 2 • Thlalak hmanga hriat rengna fiahna',
    focusModeActive: 'Focus Mode',
    proceedToStage3Btn: 'Stage 3-ah kal rawh: Thawnthu ngaihthlak →',
    stage3Title: 'Stage 3 • Hnam thawnthu leh inngaihtuahna',
    storyTimeBadge: 'Thawnthu hun',
    listenStoryBtn: 'Thawnthu ngaithla rawh',
    readingStoryToYou: 'Thawnthu chhiar mek a ni...',
    reflectionQuestionTitle: 'Inngaihtuahna zawhna:',
    completeCareSessionBtn: 'Vawiin enkawlna zo rawh →',
    congratulations: (honorific) => `I ti tha lutuk e, ${honorific}!`,
    sessionCompletedTitle: 'Vawiin hun chu hlawhtling takin i zo ta!',
    sessionCompletedSubtitle: 'I rilru leh hriatna i hmang tha hle mai. SNEHA chu i kiangah a awm reng e!',
    vitalityScore: 'Rilru Chakna',
    accuracyScore: 'Dikna Score',
    domainStimulated: 'Hriatna Hman',
    returnToSetupBtn: 'Setup-ah kir rawh',
    restartSessionBtn: 'Tih nawn lehna',
    micTapToRespond: 'Chhang turin a laia mic hi hmet rawh',
    micListening: 'NGAITHLA MEK... FIAH TAKIN SAWI RAWH',
    micSpeaking: 'SNEHA A TAWNG MEK...',
    micTapToTalk: 'SNEHA BIAK NAN HMET RAWH',
    micSuggestionHint: 'Tawngin sawi rawh le emaw a chunga mi hi hmet rawh',
    exitModalTitle: 'Chhuah i duh em?',
    exitModalDesc: 'I chhuah chuan Enkawltu Setup a inhawng ang.',
    stayInSessionBtn: 'Awm rih rawh',
    exitToSetupBtn: 'Chhuak rawh',
    activitiesModalTitle: 'Rilru Chawlhna leh Games',
    activitiesModalSubtitle: 'Hriatna tiharh turin pakhat thlang rawh:',
    closeBtn: 'Khar rawh',
    tryAnotherPictureBtn: 'Thlalak dang en rawh 🔄',
    part1Badge: 'Part 1: Zawhna 3-te',
    part2Badge: 'Part 2: Thlalak hriatna',
    part3Badge: 'Part 3: Thawnthu',
    part1Desc: 'Tawngka chhanna dik',
    part2Desc: 'Thlalak hriat rengna',
    part3Desc: 'Inngaihtuahna hlawhtling',
    startAnotherSessionBtn: 'Tih nawn lehna',
    returnToCaregiverBtn: 'Enkawltu-ah kir rawh',
    quickVoiceChipsQ1: ['☕ Zing thingpui thlum sa tui tak', '☀️ Vawiin boruak a nuam hle mai', '🍵 Thingpui sen hang tui'],
    quickVoiceChipsQ2: ['🥁 Chapchar Kut leh Krismas ruai', '🪔 Kut ropui leh hla sak ho', '💃 Hlim tak a chhungkua inkhawm'],
    quickVoiceChipsQ3: ['🌊 Tlang lui mawi leh tui thiang', '🏞️ Aizawl tlang ram leh huan', '🌅 Tlai ni tlak dawn boruak'],
    quickVoiceChipsStage2: ['☕ Thingpui no leh kettle', '🥁 Hnam kut tumkhau', '🛶 Lui kam leh lawng mawi tak'],
    quickVoiceChipsStage3: ['❤️ Chhungkua leh hmangaihna', '🌾 Nunhlui hlimawm tak', '🌟 Hriat reng tlak hun ropui']
  },

  en: {
    greeting: (honorific) => `Hello, ${honorific}!`,
    stage1Badge: 'Stage 1 • Chat (1/3)',
    stage2Badge: 'Stage 2 • Image Recall',
    stage3Badge: 'Stage 3 • Cultural Story',
    completedBadge: 'Completed',
    lovingCareSetBy: (caregiver) => `Loving care set by: ${caregiver}`,
    activitiesBtn: 'Activities',
    caregiverBtn: 'Caregiver',
    languageBtn: 'Language',
    stage1ChatTitle: (cur, total) => `Stage 1 • Conversational Voice Question ${cur} of ${total}`,
    questionNumberBadge: (cur, total) => `Question ${cur}/${total}`,
    repeatBtn: 'Repeat',
    needHintBtn: '💡 Need a Hint?',
    hideHintBtn: 'Hide Hint',
    hintTitle: 'Gentle Clue from SNEHA:',
    listenToHintBtn: 'Listen to Hint',
    hintSpokenCue: 'Take your time and speak naturally at your own pace',
    heardVoice: 'Heard Your Voice:',
    listeningLive: 'Listening live...',
    captured: 'Captured',
    listeningPrompt: 'Speak aloud into your microphone...',
    snehaResponseTitle: "SNEHA's Spoken Response to You:",
    sampleAnswerPrompt: '💡 Speak into the mic below, or tap a sample answer:',
    nextQuestionBtn: () => 'Next Question →',
    proceedToStage2Btn: 'Proceed to Stage 2: Image Recall →',
    stage2Title: 'Stage 2 • Cultural Image Memory Recall',
    focusModeActive: 'Focus Mode Active',
    proceedToStage3Btn: 'Proceed to Stage 3: Cultural Storytelling →',
    stage3Title: 'Stage 3 • Cultural Heritage Story & Calm Reflection',
    storyTimeBadge: 'Story Time',
    listenStoryBtn: 'Listen Aloud',
    readingStoryToYou: 'Reading Story to You...',
    reflectionQuestionTitle: 'Reflection Question:',
    completeCareSessionBtn: "Complete Today's SNEHA Care Session →",
    congratulations: (honorific) => `Congratulations, ${honorific}!`,
    sessionCompletedTitle: 'Care Session Completed Successfully',
    sessionCompletedSubtitle: 'You completed today’s session with calm confidence. SNEHA is always here for you!',
    vitalityScore: 'Cognitive Engagement',
    accuracyScore: 'Accuracy Score',
    domainStimulated: 'Domain Stimulated',
    returnToSetupBtn: 'Return to Primary Setup',
    restartSessionBtn: 'Restart Care Session',
    micTapToRespond: 'Tap center mic to respond',
    micListening: 'LISTENING LIVE... SPEAK NATURALLY',
    micSpeaking: 'SNEHA IS SPEAKING WITH YOU...',
    micTapToTalk: 'TAP TO TALK WITH SNEHA',
    micSuggestionHint: 'Speak in your voice or tap any suggestion above',
    exitModalTitle: 'Exit Care Session?',
    exitModalDesc: 'Are you sure you want to exit? Caregiver primary setup will open.',
    stayInSessionBtn: 'Stay in Session',
    exitToSetupBtn: 'Exit to Caregiver Setup',
    activitiesModalTitle: 'Cognitive Activities Hub',
    activitiesModalSubtitle: 'Select an activity to stimulate memory and recall:',
    closeBtn: 'Close',
    tryAnotherPictureBtn: 'Try Another Picture 🔄',
    part1Badge: 'Part 1: 3 Chat Qs',
    part2Badge: 'Part 2: Image Recall',
    part3Badge: 'Part 3: Story Recall',
    part1Desc: 'Voice response verified',
    part2Desc: 'Visual memory matched',
    part3Desc: 'Story reflection completed',
    startAnotherSessionBtn: 'Start Another Session',
    returnToCaregiverBtn: 'Return to Caregiver',
    quickVoiceChipsQ1: ['☕ Hot morning milk tea with ginger', '☀️ Pleasant fresh sunny morning', '🍵 Warm Assam tea'],
    quickVoiceChipsQ2: ['🥁 Celebrating Rongali Bihu with family', '🪔 Diwali lights and sweets', '💃 Traditional dance & pitha'],
    quickVoiceChipsQ3: ['🌊 Serene Brahmaputra river ghats', '🏞️ Hometown village and lush green hills', '🌅 Sacred riverside sunset'],
    quickVoiceChipsStage2: ['☕ Hot traditional chai kettle & cup', '🥁 Festive cultural dholak drum', '🛶 Peaceful river boat'],
    quickVoiceChipsStage3: ['❤️ Warm love and family joy', '🌾 Peace in nature and celebration', '🌟 Cherished childhood memories']
  }
};

/** Patient screen text for a language; English when the language has no patient-screen translation. */
export const getPatientUI = (lang: string): PatientUIStrings => {
  return PATIENT_UI_TRANSLATIONS[lang] || PATIENT_UI_TRANSLATIONS.en;
};
