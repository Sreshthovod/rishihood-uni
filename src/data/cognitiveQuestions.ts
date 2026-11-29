import { SupportedLanguage } from '../types/sneha';

export type CoreCognitiveLang = 'as' | 'lus' | 'hi' | 'en';
export type LangTextMap = Record<CoreCognitiveLang, string> & Partial<Record<SupportedLanguage, string>>;
export type LangKeywordsMap = Record<CoreCognitiveLang, string[]> & Partial<Record<SupportedLanguage, string[]>>;

export interface CognitiveQuestion {
  id: string;
  stage: 'cultural_easy' | 'cognitive_assessment';
  category: 'cultural_comfort' | 'family_recall' | 'temporal_orientation' | 'routine_sequencing' | 'semantic_naming';
  domain: string;
  stageLabel: LangTextMap;
  questionText: (patientName: string, familyMemberName?: string) => LangTextMap;
  expectedKeywords: LangKeywordsMap;
  encouragingReply: (patientHonorific: string) => LangTextMap;
  hint: (patientHonorific: string, familyMemberName?: string) => LangTextMap;
}

export const COGNITIVE_QUESTIONS: CognitiveQuestion[] = [
  // ───────────────────────────────────────────────
  // STAGE 1: EASY CULTURAL & WARM REMINISCENCE
  // ───────────────────────────────────────────────
  {
    id: 'cq-1-greeting-comfort',
    stage: 'cultural_easy',
    category: 'cultural_comfort',
    domain: 'Cultural & Semantic Memory',
    stageLabel: {
      en: 'Warm Cultural Welcome • Step 1',
      as: 'পুৱাৰ সুখানুভূতি আৰু সম্ভাষণ • ১ম পদক্ষেপ',
      lus: 'Zing boruak leh chibai • Step 1',
      hi: 'सुबह की सुखद शुरुआत • चरण 1'
    },
    questionText: (name: string) => ({
      en: `Hello ${name}! Did you enjoy your warm morning tea today, and how is the weather outside?`,
      as: `নমস্কাৰ ${name}! আজি পুৱাৰ চাহ কাপ কেনে পালে, আৰু বাহিৰৰ বতৰটো কেনে লাগিছে?`,
      lus: `Chibai ${name}! Zing thingpui i in tawh em? Vawiin boruak chu engnge a an le?`,
      hi: `नमस्ते ${name}! आज सुबह की ताज़ा चाय कैसी रही, और आज बाहर का मौसम कैसा लग रहा है?`
    }),
    expectedKeywords: {
      en: ['tea', 'chai', 'good', 'nice', 'morning', 'cup', 'fine', 'cold', 'warm', 'sunny', 'fresh', 'pleasant', 'yes'],
      as: ['চাহ', 'ভাল', 'পুৱা', 'ৰ’দ', 'বতাহ', 'সুন্দৰ', 'হাঁ', 'খালে'],
      lus: ['thingpui', 'tui', 'tha', 'zing', 'khua', 'lum', 'vawt', 'aw'],
      hi: ['चाय', 'अच्छी', 'सुबह', 'बढ़िया', 'मौसम', 'धूप', 'ठंड', 'हाँ', 'ताज़ा']
    },
    encouragingReply: (honorific: string) => ({
      en: `That sounds so refreshing, ${honorific}! Starting the day with warmth brings such peaceful energy.`,
      as: `বৰ সুন্দৰ কথা, ${honorific}! পুৱাৰ এনে শান্ত পৰিৱেশে মনটোলৈ বহুত প্ৰশান্তি কঢ়িয়াই আনে।`,
      lus: `A va tha em, ${honorific}! Zing boruak nuam tak hian rilru a tihahdam thin e.`,
      hi: `सुनकर बहुत अच्छा लगा, ${honorific}! सुबह की शांति और ताज़गी पूरे दिन को सुखद बना देती है।`
    }),
    hint: (_honorific: string) => ({
      en: `You can tell me if you had sweet milk tea, black tea, or water, and whether it feels sunny, breezy, or cool today!`,
      as: `আপুনি পুৱা ৰঙা চাহ বা গাখীৰ চাহ খালে নে নাই, আৰু বাহিৰত ৰ’দ নে বতাহ অনুভৱ হৈছে কওকচোন!`,
      lus: `Thingpui thlum nge thingpui sen i in, vawiin boruak a lum nge a vawt tih i sawi thei e!`,
      hi: `आप बता सकते हैं कि आपने मीठी दूध वाली चाय पी या काली चाय, और आज बाहर धूप खिली है या सुहानी हवा चल रही है!`
    })
  },
  {
    id: 'cq-2-cultural-festival',
    stage: 'cultural_easy',
    category: 'cultural_comfort',
    domain: 'Cultural & Semantic Memory',
    stageLabel: {
      en: 'Cultural Celebration & Festival • Step 2',
      as: 'ঐতিহ্য আৰু প্ৰিয় উৎসৱৰ সোঁৱৰণি • ২য় পদক্ষেপ',
      lus: 'Hnam Kut leh Ruai ropui • Step 2',
      hi: 'पारंपरिक त्योहार व पर्व की यादें • चरण 2'
    },
    questionText: () => ({
      en: `What is your favorite traditional festival or celebration that brings your family together?`,
      as: `আপোনাৰ আটাইতকৈ প্ৰিয় বিহু বা পৰিয়ালৰ লগত উদ্‌যাপন কৰা উৎসৱৰ কথা কওকচোন?`,
      lus: `Chapchar Kut emaw Krismas hun laia i hlimhlawp ber leh chhungkua inkhawm thin kha min hrilh thei em?`,
      hi: `आपका सबसे पसंदीदा त्योहार कौन सा है, जैसे दीवाली, होली या कोई पारिवारिक पर्व?`
    }),
    expectedKeywords: {
      en: ['bihu', 'diwali', 'kut', 'christmas', 'chapchar', 'holi', 'puja', 'festival', 'sweets', 'family', 'dance', 'lights', 'food'],
      as: ['বিহু', 'পূজা', 'উৎসৱ', 'নাচ', 'গান', 'পিঠা', 'পৰিয়াল', 'ৰঙালী', 'ভোগালী'],
      lus: ['chapchar', 'kut', 'krismas', 'ruai', 'hla', 'chhungkua', 'lam'],
      hi: ['दीवाली', 'होली', 'पूजा', 'त्योहार', 'मिठाई', 'परिवार', 'दिए', 'रंग']
    },
    encouragingReply: (honorific: string) => ({
      en: `Such beautiful cultural memories, ${honorific}! The laughter, festive meals, and family warmth are unforgettable.`,
      as: `কিমান যে শুৱনি স্মৃতি, ${honorific}! বিহুৰ পিঠা-পনা আৰু পৰিয়ালৰ আনন্দ চিৰসেউজ।`,
      lus: `Kut hlimawm tak a nih chu, ${honorific}! Chhungkua hlim taka awmho tluka hlu a awm lo.`,
      hi: `वाह, कितनी सुंदर यादें हैं, ${honorific}! त्योहारों की मिठास और अपनों का साथ दिल को खुश कर देता है।`
    }),
    hint: (_honorific: string) => ({
      en: `Think of joyful times like Rongali Bihu, Durga Puja, Diwali, or Christmas, with songs, sweets, and laughter with family!`,
      as: `ৰঙালী বিহুৰ ঢোল আৰু পিঠা, দুৰ্গা পূজা, বা দীপাৱলীৰ চাকি আৰু পৰিয়ালৰ আনন্দৰ কথা মনত পেলাওক!`,
      lus: `Chapchar Kut, Krismas, emaw chhungkua inkhawm laia ruai tui tak leh hlimhlawp hun kha ngaihtuah teh!`,
      hi: `दीवाली के दीप, होली के रंग, या दुर्गा पूजा में परिवार के साथ बनी मिठाइयों और खुशियों को याद कीजिए!`
    })
  },
  {
    id: 'cq-3-hometown-landscape',
    stage: 'cultural_easy',
    category: 'cultural_comfort',
    domain: 'Cultural & Semantic Memory',
    stageLabel: {
      en: 'Hometown Nostalgia • Step 3',
      as: 'আপোন গাঁও আৰু নদীৰ স্মৃতি • ৩য় পদক্ষেপ',
      lus: 'Pianna khua leh tlang mawi • Step 3',
      hi: 'मातृभूमि व पवित्र नदी का स्मरण • चरण 3'
    },
    questionText: () => ({
      en: `Can you name a scenic place or a river from your beloved hometown that you cherish?`,
      as: `ব্ৰহ্মপুত্ৰৰ শান্ত পাৰ অথবা আপোনাৰ আপোন গাঁওখনৰ কোনো এটি বিশেষ স্মৃতি মনত আছেনে?`,
      lus: `I khua emaw i chenna tlangram mawi tak leh lui chanchin min hrilh teh?`,
      hi: `अपनी जन्मभूमि या किसी पावन नदी जैसे गंगा जी के शांत किनारे की कोई याद बताइए?`
    }),
    expectedKeywords: {
      en: ['river', 'ganga', 'brahmaputra', 'hills', 'valley', 'aizawl', 'guwahati', 'village', 'varanasi', 'lake', 'green', 'temple', 'nature'],
      as: ['ব্ৰহ্মপুত্ৰ', 'নদী', 'গুৱাহাটী', 'গাঁও', 'পাহাৰ', 'ঘাট', 'মন্দিৰ', 'বাৰী'],
      lus: ['tlang', 'lui', 'aizawl', 'khua', 'huan', 'chhim', 'hmars'],
      hi: ['गंगा', 'नदी', 'घाट', 'वाराणसी', 'काशी', 'गाँव', 'पहाड़', 'मंदिर', 'किनारा']
    },
    encouragingReply: (honorific: string) => ({
      en: `Ah, that sacred and peaceful landscape is truly etched in your heart, ${honorific}.`,
      as: `সঁচাকৈয়ে হৃদয় জুৰাই যোৱা স্মৃতি, ${honorific}। আপোন মাটিৰ সুবাস সদায় অপৰূপ।`,
      lus: `A van mawi tak em, ${honorific}. Tlangram boruak thianghlim hi hriat reng a nuam a ni.`,
      hi: `कितना पावन और सुकून भरा दृश्य है, ${honorific}! उस जगह की शांति हमेशा मन में बसी रहती है।`
    }),
    hint: (_honorific: string) => ({
      en: `Think of sacred waters like the Brahmaputra or Ganga, or your native village with green hills, tea gardens, or ponds!`,
      as: `পৱিত্ৰ ব্ৰহ্মপুত্ৰ নদী, সেউজীয়া চাহ বাগিচা বা আপোনাৰ গাঁৱৰ পথাৰ আৰু পুখুৰীৰ কথা মনত পেলাওক!`,
      lus: `I tlangram lui mawi tak, Aizawl tlang sang, emaw i khaw tual nuam tak kha ngaihtuah teh!`,
      hi: `पवित्र गंगा जी का शांत किनारा, हरे-भरे खेत, या अपने बचपन के गाँव व नदी-तालाब को याद कीजिए!`
    })
  },

  // ───────────────────────────────────────────────
  // STAGE 2: COGNITIVE & MEMORY STIMULATION
  // ───────────────────────────────────────────────
  {
    id: 'cq-4-family-recall',
    stage: 'cognitive_assessment',
    category: 'family_recall',
    domain: 'Immediate & Family Recall',
    stageLabel: {
      en: 'Family Memory Recall • Cognitive Test',
      as: 'পৰিয়ালৰ সদস্যৰ সোঁৱৰণি • স্মৃতি পৰীক্ষা',
      lus: 'Chhungte hming hriat rengna • Memory Test',
      hi: 'पारिवारिक आत्मीय स्मरण • संज्ञानात्मक परीक्षण'
    },
    questionText: (_name: string, familyMemberName?: string) => ({
      en: `Can you tell me the name of your dear family member (like ${familyMemberName || 'your daughter or grandson'}), and what you enjoy doing together?`,
      as: `আপোনাৰ পৰিয়ালৰ মৰমৰ সদস্যজনৰ নাম (যেনে ${familyMemberName || 'জীয়াৰী বা নাতিজন'}) আৰু তেওঁৰ লগত কি কৰি ভাল পায় কব পাৰিবনে?`,
      lus: `I chhungte zinga i ngainat ber (entirnan ${familyMemberName || 'i fanu emaw i tupa'}) hming leh in inkawm thin dan min hrilh thei em?`,
      hi: `क्या आप अपने परिवार के किसी प्रिय सदस्य (जैसे ${familyMemberName || 'बिटिया या पोते'}) का नाम और उनके साथ बिताए पल याद करके बता सकते हैं?`
    }),
    expectedKeywords: {
      en: ['priya', 'aarav', 'daughter', 'grandson', 'son', 'wife', 'husband', 'carrom', 'phone', 'call', 'talk', 'sweet', 'love'],
      as: ['প্ৰিয়া', 'আৰৱ', 'জীয়াৰী', 'নাতি', 'ল’ৰা', 'পত্নী', 'কেৰম', 'ফোন', 'কথা'],
      lus: ['priya', 'aarav', 'fanu', 'tupa', 'fapa', 'nupui', 'carrom', 'phone', 'bia'],
      hi: ['प्रिया', 'आरव', 'बेटी', 'पोता', 'बेटा', 'पत्नी', 'कैरम', 'फोन', 'बातें', 'प्यार']
    },
    encouragingReply: (honorific: string) => ({
      en: `Your memory of your loved ones is so sharp and heartwarming, ${honorific}! They care for you deeply.`,
      as: `আপোনাৰ স্মৃতিশক্তি বৰ সুন্দৰ, ${honorific}! পৰিয়ালৰ সকলোৱে আপোনাক বহুত মৰম আৰু শ্ৰদ্ধা কৰে।`,
      lus: `I chhungte i hriat rengna a la tha hle mai, ${honorific}! An ngai lutuk che a nih kha.`,
      hi: `आपका स्मरण और अपनों के प्रति यह स्नेह अद्भुत है, ${honorific}! आपका परिवार आपसे बहुत प्यार करता है।`
    }),
    hint: (_honorific: string, familyMemberName?: string) => ({
      en: `You can mention ${familyMemberName || 'your son, daughter, or grandchild'}, and how you talk on the phone or share meals!`,
      as: `আপোনাৰ মৰমৰ ${familyMemberName || 'জীয়াৰী, ল’ৰা বা নাতিজনৰ'} নাম আৰু তেওঁলোকৰ লগত কথা পতা বা সময় কটোৱাৰ কথা কওক!`,
      lus: `I chhungte ${familyMemberName || 'i fapa, fanu, emaw i tupa'} hming leh an bula thingpui in emaw titi ho thin dan sawi rawh le!`,
      hi: `आप अपने प्रिय ${familyMemberName || 'बेटे, बिटिया या पोते'} का नाम और उनके साथ फोन पर बात करने या बैठने के बारे में बता सकते हैं!`
    })
  },
  {
    id: 'cq-5-temporal-orientation',
    stage: 'cognitive_assessment',
    category: 'temporal_orientation',
    domain: 'Temporal Orientation',
    stageLabel: {
      en: 'Time & Season Orientation • Cognitive Test',
      as: 'সময় আৰু দিনৰ স্থিতি নিৰ্ণয় • মানসিক পৰীক্ষা',
      lus: 'Hun leh Ni hriatchhuahna • Orientation Test',
      hi: 'समय व दिवस अभिमुखीकरण • मानसिक परीक्षण'
    },
    questionText: () => ({
      en: `Can you tell me what time of the day it is right now, or what day of the week it feels like today?`,
      as: `এতিয়া দিনটোৰ কি সময়—পুৱা, দুপৰীয়া নে আবেলি—আৰু আজি কি বাৰ কব পাৰিবনে?`,
      lus: `Tuna hi chawhma nge chawhnu, chutiang bawkin vawiin hi kar tluan ni engzatna nge ni le?`,
      hi: `क्या आप बता सकते हैं कि अभी दिन का कौन सा समय है—सुबह, दोपहर या शाम—और आज क्या वार है?`
    }),
    expectedKeywords: {
      en: ['morning', 'afternoon', 'evening', 'night', 'today', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
      as: ['পুৱা', 'দুপৰীয়া', 'আবেলি', 'সন্ধিয়া', 'বাৰ', 'সোমবাৰ', 'মঙলবাৰ', 'বুধবাৰ', 'বৃহস্পতিবাৰ', 'শুক্ৰবাৰ', 'শনিবাৰ', 'দেওবাৰ'],
      lus: ['zing', 'chawhma', 'chawhnu', 'tlai', 'zan', 'thawhtanni', 'thawhlehni', 'nilaini', 'ningani', 'zirtawpni', 'inrinni', 'chawlhni'],
      hi: ['सुबह', 'दोपहर', 'शाम', 'रात', 'दिन', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार', 'रविवार']
    },
    encouragingReply: (honorific: string) => ({
      en: `Excellent orientation, ${honorific}! You are fully attuned to the present moment.`,
      as: `অতি উত্তম, ${honorific}! সময় আৰু দিনৰ প্ৰতি আপোনাৰ এই সজাগতা বৰ প্ৰশংসনীয়।`,
      lus: `I ti tha lutuk e, ${honorific}! I rilru a fim tha hle mai.`,
      hi: `बहुत ही सुंदर, ${honorific}! वर्तमान समय और दिवस के प्रति आपकी सजगता बहुत अच्छी है।`
    }),
    hint: (_honorific: string) => ({
      en: `Look at the light outside the window: is the sun shining bright for morning or afternoon? You can say morning or any day of the week!`,
      as: `খিৰিকীৰ বাহিৰলৈ চাওক: এতিয়া ৰ’দ ওলাইছে নে আবেলি হৈছে? পুৱা, দুপৰীয়া বা আজিৰ বাৰটো (যেনে সোমবাৰ, শুক্ৰবাৰ) কওক!`,
      lus: `Tukverh pawn lam en teh: ni a la eng em? Zing nge chawhnu, kar tluan ni engzatna nge sawi rawh le!`,
      hi: `खिड़की से बाहर देखिए: क्या सुबह की ताज़गी है या दोपहर की धूप? आप 'सुबह', 'दोपहर' या आज का वार बता सकते हैं!`
    })
  },
  {
    id: 'cq-6-routine-sequencing',
    stage: 'cognitive_assessment',
    category: 'routine_sequencing',
    domain: 'Executive & Sequencing',
    stageLabel: {
      en: 'Executive Sequencing • Cognitive Test',
      as: 'দৈনন্দিন ক্ৰমিক কাৰ্য্য স্মৰণ • কাৰ্য্যকৰী পৰীক্ষা',
      lus: 'Nitina tih thin indawt thiamna • Sequencing Test',
      hi: 'दैनिक दिनचर्या क्रमबद्धता • संज्ञानात्मक परीक्षण'
    },
    questionText: () => ({
      en: `In your daily routine, what is the step you usually do after waking up—like washing your face, stretching, or drinking water?`,
      as: `পুৱা সাৰ পাই আপুনি প্ৰথমে কি কৰে—মুখ ধোৱা, পানী খোৱা নে তুলসীৰ তলত প্ৰণাম কৰা?`,
      lus: `Zing i thawh hlim hian engnge i tih hmasak ber thin—hmai phih, tui in, nge thingpui in?`,
      hi: `सुबह सोकर उठने के बाद आप सबसे पहले क्या करते हैं—जैसे हाथ-मुँह धोना, पानी पीना या प्रार्थना करना?`
    }),
    expectedKeywords: {
      en: ['wake', 'wash', 'water', 'brush', 'tea', 'walk', 'prayer', 'tulsi', 'exercise', 'chai'],
      as: ['মুখ', 'ধোৱা', 'পানী', 'চাহ', 'তুলসী', 'প্ৰাৰ্থনা', 'খোজ', 'সাৰ'],
      lus: ['phih', 'tui', 'thingpui', 'tawngtai', 'thawh', 'ke'],
      hi: ['मुँह', 'हाथ', 'पानी', 'चाय', 'तुलसी', 'प्रार्थना', 'टहलना', 'पूजा']
    },
    encouragingReply: (honorific: string) => ({
      en: `Wonderful, ${honorific}! Maintaining that healthy daily sequence keeps both body and mind agile.`,
      as: `বৰ সুন্দৰ অভ্যাস, ${honorific}! এই স্বাস্থ্যকৰ নিয়মবোৰে শৰীৰ আৰু মন সদায় সতেজ ৰাখে।`,
      lus: `Zing dan tha tak a nih chu, ${honorific}! Hriselna atana tha lutuk a ni.`,
      hi: `शाबाश, ${honorific}! यह स्वस्थ और अनुशासित दिनचर्या आपके मन व शरीर को हमेशा चुस्त रखती है।`
    }),
    hint: (_honorific: string) => ({
      en: `Think of your peaceful morning habit: brushing your teeth, splashing cool water on your face, a warm cup of water, or morning prayers!`,
      as: `পুৱাৰ অভ্যাসৰ কথা ভাবক: মুখ ধোৱা, দাঁত ঘঁহা, এক গিলাচ পানী খোৱা, বা প্ৰাৰ্থনা কৰা!`,
      lus: `Zing thawh ruala i tih thin: hmai phih, ha nawh, tui in, nge tawngtai?`,
      hi: `अपनी सुबह की आदत याद कीजिए: मुँह धोना, ताज़ा पानी पीना, ब्रश करना, या भगवान की पूजा करना!`
    })
  },
  {
    id: 'cq-7-semantic-naming',
    stage: 'cognitive_assessment',
    category: 'semantic_naming',
    domain: 'Language & Naming',
    stageLabel: {
      en: 'Semantic Object Naming • Cognitive Test',
      as: 'বস্তুৰ চিনাকী আৰু ভাষা প্ৰয়োগ • ভাষা পৰীক্ষা',
      lus: 'Thil hming koh thiamna • Naming Test',
      hi: 'वस्तु अभिज्ञान व नामकरण • भाषा परीक्षण'
    },
    questionText: () => ({
      en: `What do we call the vessel or cup we hold in our hands to sip hot aromatic tea from?`,
      as: `আমি গৰম চাহ চুমুক দি খোৱা পাত্ৰটোক কি বুলি কোৱা হয়?`,
      lus: `Thingpui sa tui tak kan inna no emaw fian hi engnge a hming le?`,
      hi: `हम हाथ में पकड़कर जिससे गरम चाय पीते हैं, उस बर्तन या प्याली को क्या कहते हैं?`
    }),
    expectedKeywords: {
      en: ['cup', 'glass', 'mug', 'clay', 'pot', 'saucer', 'kulhad', 'chal'],
      as: ['কাপ', 'গিলাচ', 'বাটি', 'চাহৰ কাপ'],
      lus: ['no', 'thingpui no', 'fian'],
      hi: ['कप', 'प्याली', 'कुल्हड़', 'गिलास', 'प्याला']
    },
    encouragingReply: (honorific: string) => ({
      en: `Spot on, ${honorific}! Your vocabulary and quick recall are fantastic. You completed today's session beautifully!`,
      as: `একেবাৰে সঠিক, ${honorific}! আপোনাৰ ভাষা আৰু নাম স্মৰণ অতি নিপুণ। আজিৰ সকলো প্ৰশ্ন আপুনি অতি সুন্দৰকৈ সম্পূৰ্ণ কৰিলে!`,
      lus: `A dik chiah e, ${honorific}! I rilru leh tawngkauchheh a la fiah tha hle mai. Vawiin chu i ti tha lutuk e!`,
      hi: `बिल्कुल सही, ${honorific}! आपका शब्द-ज्ञान और तुरंत पहचानना बेहद प्रशंसनीय है। आज का सत्र आपने बहुत ही सुंदर तरीके से पूरा किया!`
    }),
    hint: (_honorific: string) => ({
      en: `It has a little handle on the side to hold hot drinks safely—it starts with the letter 'C' for Cup or Mug!`,
      as: `গৰম চাহ খাবলৈ হাতত ধৰা হাতল থকা পাত্ৰটো—যাক চাহৰ 'কাপ' বা 'গিলাচ' বুলি কয়!`,
      lus: `Thingpui in nan kan vawn thin, a vawnna awm chi kha 'Thingpui no' a ni e!`,
      hi: `जिसमें छोटा सा हैंडल होता है ताकि हाथ न जले—उसे 'चाय का कप', 'प्याली' या 'कुल्हड़' कहते हैं!`
    })
  }
];
