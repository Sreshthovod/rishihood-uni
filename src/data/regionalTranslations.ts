import { SupportedLanguage } from '../types/sneha';
import { as } from './translations/as';
import { mni } from './translations/mni';
import { ne } from './translations/ne';
import { kha } from './translations/kha';
import { brx } from './translations/brx';
import { lus } from './translations/lus';
import { en } from './translations/en';
import { hi } from './translations/hi';
import { ta } from './translations/ta';
import { te } from './translations/te';
import { bn } from './translations/bn';
import { mr } from './translations/mr';
import { kn } from './translations/kn';
import { gu } from './translations/gu';
import { ml } from './translations/ml';

export interface LanguageMeta {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
  greetingPrefix: string;
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  { code: 'as', name: 'Assamese (অসমীয়া)', nativeName: 'অসমীয়া', greetingPrefix: 'নমস্কাৰ' },
  { code: 'lus', name: 'Mizo (Mizoram)', nativeName: 'Mizo ṭawng', greetingPrefix: 'Chibai' },
  { code: 'hi', name: 'Hindi (हिंदी)', nativeName: 'हिंदी', greetingPrefix: 'नमस्ते' },
  { code: 'en', name: 'English', nativeName: 'English', greetingPrefix: 'Hello' }
];

export interface CompanionLanguagePack {
  switchAnnouncement: string;
  welcomeGreeting: string;
  starterPrompts: string[];
  priyaReply: string;
  aaravReply: string;
  varanasiReply: string;
  chaiReply: string;
  tulsiReply: string;
  medicineReply: string;
  genericReplies: string[];
}

export const COMPANION_LANGUAGE_PACKS: Record<SupportedLanguage, CompanionLanguagePack> = {
  en: {
    switchAnnouncement: "Namaste Dada ji, I will now speak with you in English.",
    welcomeGreeting: "Namaste! I hope your morning tea was refreshing. How is your garden looking today?",
    starterPrompts: [
      "Tell me about daughter Priya in Pune",
      "Remind me of the morning Tulsi plant routine",
      "What music did I love in Varanasi?",
      "What is my favorite afternoon tea?",
      "I am feeling a little tired today"
    ],
    priyaReply: "How wonderful to speak of Priya, Dada ji! She loves you so dearly and calls every evening from Pune. Would you like to view your family album together?",
    aaravReply: "Ah, Aarav! Your grandson with whom you play carrom. He must be studying diligently in Pune. He always remembers your sweet advice!",
    varanasiReply: "Varanasi is forever in your heart, Dada ji. The gentle sounds of the river Ganga and the bells of the evening aarti bring so much peace.",
    chaiReply: "A warm cup of ginger cardamom chai or brass filter coffee warms the soul, Dada ji. Make sure you sip it slowly and enjoy every drop.",
    tulsiReply: "Your plants bring so much fresh life to the home, Dada ji. Watering the green Tulsi every morning is such a serene ritual.",
    medicineReply: "Staying on time with your health care is so wise, Dada ji. Your independent reminders are kept updated on your dashboard.",
    genericReplies: [
      "I am listening with an open heart, Dada ji. Tell me more about your cherished memories today.",
      "It is so delightful to hear your voice, Dada ji. You speak with such warmth and calm.",
      "I am right here with you, Dada ji. Would you enjoy a pleasant story or a photo quiz?"
    ]
  },
  hi: {
    switchAnnouncement: "नमस्ते दादा जी, अब मैं आपसे हिंदी में बात करूँगी।",
    welcomeGreeting: "नमस्ते रमेश दादा जी! आशा है आपकी सुबह की चाय ताज़ा रही होगी। आज आपकी बालकनी के पौधे कैसे हैं?",
    starterPrompts: [
      "पुणे में बेटी प्रिया के बारे में बताएं",
      "सुबह तुलसी के पौधे की दिनचर्या याद दिलाएं",
      "वाराणसी में मुझे कौन सा संगीत पसंद था?",
      "शाम की अदरक वाली चाय के बारे में बताएं",
      "आज मुझे थोड़ा थकान महसूस हो रहा है"
    ],
    priyaReply: "प्रिया बिटिया की बात करके कितना सुख मिलता है, दादा जी! वह आपको बहुत याद करती है और हर शाम पुणे से फोन करती है।",
    aaravReply: "अरे वाह, आरव! आपका प्यारा पोता जिसके साथ आप कैरम खेलते हैं। वह पुणे में खूब मन लगाकर पढ़ाई कर रहा है!",
    varanasiReply: "वाराणसी की यादें तो दिल को छू जाती हैं, दादा जी। गंगा जी का शांत किनारा और दशाश्वमेध घाट की आरती कितना सुकून देती है।",
    chaiReply: "अदरक और इलायची वाली गरमा-गरम चाय तो आत्मा को तृप्त कर देती है, दादा जी। आराम से बैठकर चुस्की लीजिए।",
    tulsiReply: "सुबह-सुबह तुलसी जी को जल देना बहुत ही पुण्य और शांति का कार्य है, दादा जी। आपके पौधे कितने हरे-भरे हैं।",
    medicineReply: "अपनी सेहत और दवाई का समय पर ध्यान रखना बहुत ज़रूरी है, दादा जी। आपके रिमाइंडर्स सुरक्षित हैं।",
    genericReplies: [
      "मैं पूरे मन से आपकी बात सुन रही हूँ, दादा जी। मुझे अपने पुराने दिनों की कोई सुंदर बात सुनाइए।",
      "आपकी आवाज़ सुनकर बहुत प्रसन्नता होती है, दादा जी। आप हमेशा ऐसे ही मुस्कुराते रहिए।",
      "मैं हमेशा आपके साथ हूँ, दादा जी। क्या आप कोई सुंदर कथा सुनना पसंद करेंगे?"
    ]
  },
  ta: {
    switchAnnouncement: "வணக்கம் தாத்தா, இனி நான் உங்களுடன் தமிழில் பேசுவேன்.",
    welcomeGreeting: "வணக்கம் ரமேஷ் தாத்தா! காலை தேநீர் சுவையாக இருந்ததா? உங்கள் வீட்டுத் தோட்டம் இன்று எப்படி இருக்கிறது?",
    starterPrompts: [
      "பூனேயில் இருக்கும் மகள் பிரியாவை பற்றி சொல்லுங்கள்",
      "காலை துளசி செடி பழக்கத்தை நினைவூட்டுங்கள்",
      "எனக்கு பிடித்த இசை பற்றி பேசுங்கள்",
      "மாலை இஞ்சி டீ பற்றி சொல்லுங்கள்",
      "இன்று கொஞ்சம் சோர்வாக இருக்கிறது"
    ],
    priyaReply: "மகள் பிரியாவை பற்றி பேசுவது எவ்வளவு மகிழ்ச்சி, தாத்தா! அவள் தினமும் மாலையில் பூனேயிலிருந்து உங்களை அன்புடன் அழைக்கிறாள்.",
    aaravReply: "பேரன் ஆரவ்! அவருடன் நீங்கள் கேரம் விளையாடுவீர்கள் அல்லவா? அவன் நன்றாக படித்து உங்கள் ஆசிகளை பெறுகிறான்.",
    varanasiReply: "வாரணாசி மற்றும் கங்கை நதிக்கரையின் நினைவுகள் உங்கள் மனதில் எப்போதும் அமைதியைத் தருகின்றன, தாத்தா.",
    chaiReply: "இஞ்சி ஏலக்காய் மணக்கும் சூடான தேநீர் அல்லது பில்டர் காபி மனதுக்கு மிகவும் இதமானது, தாத்தா.",
    tulsiReply: "தினமும் காலையில் துளசிக்கு நீர் ஊற்றுவது மிகவும் மன அமைதியைத் தரும் நல்ல பழக்கம், தாத்தா.",
    medicineReply: "மருந்துகளை சரியான நேரத்தில் சாப்பிடுவது மிகவும் நல்லது, தாத்தா. உங்கள் பாதுகாப்பு நினைவூட்டல் தயாராக உள்ளது.",
    genericReplies: [
      "நான் உங்கள் பேச்சை அன்போடு கேட்கிறேன், தாத்தா. சொல்லுங்கள்.",
      "உங்கள் குரலைக் கேட்பது எனக்கு மிகவும் மகிழ்ச்சியாக இருக்கிறது, தாத்தா.",
      "நான் உங்களுடன் எப்போதும் துணையாக இருக்கிறேன், தாத்தா."
    ]
  },
  te: {
    switchAnnouncement: "నమస్కారం తాతగారు, ఇకపై నేను మీతో తెలుగులో మాట్లాడతాను.",
    welcomeGreeting: "నమస్కారం రమేష్ తాతగారు! ఉదయపు టీ తాగారా? ఈరోజు మీ బాల్కనీ మొక్కలు ఎలా ఉన్నాయి?",
    starterPrompts: [
      "పూణేలో ఉన్న కూతురు ప్రియ గురించి చెప్పండి",
      "ఉదయపు తులసి పూజ దినచర్యను గుర్తుచేయండి",
      "నాకు ఇష్టమైన సంగీతం గురించి మాట్లాడండి",
      "సాయంత్రం అల్లం టీ గురించి చెప్పండి",
      "ఈరోజు నాకు కొంచెం అలసటగా ఉంది"
    ],
    priyaReply: "కూతురు ప్రియ గురించి వినడం చాలా ఆనందంగా ఉంది, తాతగారు! ఆమె ప్రతిరోజూ సాయంత్రం పూణే నుండి మీకు ఫోన్ చేస్తుంది.",
    aaravReply: "మనవడు ఆరవ్! అతనితో మీరు క్యారమ్స్ ఆడతారు కదా? వాడు పూణేలో బాగా చదువుకుంటున్నాడు.",
    varanasiReply: "వారణాసి గంగా హారతి మరియు తీరపు జ్ఞాపకాలు ఎంతో ప్రశాంతతను అందిస్తాయి, తాతగారు.",
    chaiReply: "వేడి వేడి అల్లం యాలకుల టీ తాగడం శరీరానికి, మనస్సుకు ఎంతో హాయిగా ఉంటుంది, తాతగారు.",
    tulsiReply: "ప్రతి ఉదయం తులసి మొక్కకు నీరు పోయడం ఎంతో పవిత్రమైన అలవాటు, తాతగారు.",
    medicineReply: "సమయానికి మందులు వేసుకోవడం చాలా ముఖ్యం, తాతగారు. మీ ఆరోగ్యం మాకు ముఖ్యం.",
    genericReplies: [
      "నేను శ్రద్ధగా వింటున్నాను తాతగారు, మీ జ్ఞాపకాలను నాతో పంచుకోండి.",
      "మీ మాటలు వినడం ఎంతో సంతోషాన్ని ఇస్తుంది, తాతగారు.",
      "నేను ఎప్పుడూ మీకు తోడుగా ఉంటాను, తాతగారు."
    ]
  },
  bn: {
    switchAnnouncement: "নমস্কার দাদু, এবার আমি আপনার সাথে বাংলায় কথা বলব।",
    welcomeGreeting: "নমস্কার রমেশ দাদু! সকালের চা কেমন ছিল? আজ আপনার বাগানের গাছগুলো কেমন আছে?",
    starterPrompts: [
      "পুনেতে মেয়ে প্রিয়ার কথা বলুন",
      "সকালের তুলসী গাছের রুটিন মনে করিয়ে দিন",
      "বারাণসীতে আমার প্রিয় গান কী ছিল?",
      "বিকেলের আদা চায়ের কথা বলুন",
      "আজ একটু ক্লান্তি লাগছে"
    ],
    priyaReply: "মেয়ে প্রিয়ার কথা শুনে খুব ভালো লাগলো, দাদু! প্রিয়া আপনাকে খুব ভালোবাসে এবং রোজ সন্ধ্যায় ফোন করে।",
    aaravReply: "নাতি আরভ! যার সাথে আপনি ক্যারাম খেলতেন। সে পুনেতে খুব মন দিয়ে পড়াশোনা করছে।",
    varanasiReply: "বারাণসীর গঙ্গার ঘাট আর সন্ধ্যার আরতির স্মৃতি চিরকাল মনে শান্তি এনে দেয়, দাদু।",
    chaiReply: "গরম আদা-এলাচের চা মন ভালো করে দেয়, দাদু। ধীরে ধীরে উপভোগ করে খান।",
    tulsiReply: "সকালে তুলসী গাছে জল দেওয়া মনকে খুব শান্ত রাখে, দাদু।",
    medicineReply: "সময়মতো ওষুধ নেওয়া খুব দরকার, দাদু। আপনার স্বাস্থ্য সবসময় সুন্দর থাকুক।",
    genericReplies: [
      "আমি মন দিয়ে শুনছি দাদু, আপনার সুখের স্মৃতির কথা বলুন।",
      "আপনার মিষ্টি কথা শুনে খুব আনন্দ হচ্ছে, দাদু।",
      "আমি সব সময় আপনার পাশে আছি, দাদু।"
    ]
  },
  mr: {
    switchAnnouncement: "नमस्कार आजोबा, आता मी तुमच्याशी मराठीत बोलेन.",
    welcomeGreeting: "नमस्कार रमेश आजोबा! सकाळचा चहा छान झाला ना? आज तुमची बागेतील झाडे कशी आहेत?",
    starterPrompts: [
      "पुण्यातील मुलगी प्रियाबद्दल सांगा",
      "सकाळच्या तुळशीच्या पूजेची आठवण करून द्या",
      "मला आवडणाऱ्या जुन्या गाण्यांबद्दल बोला",
      "संध्याकाळच्या आल्याच्या चहाबद्दल सांगा",
      "आज मला थोडा थकवा जाणवतोय"
    ],
    priyaReply: "मुलगी प्रियाची आठवण काढून खूप आनंद झाला, आजोबा! ती रोज संध्याकाळी पुण्याहून तुम्हाला प्रेमाने फोन करते.",
    aaravReply: "नातू आरव! ज्याच्यासोबत तुम्ही कॅरम खेळता. तो पुण्यात खूप मन लावून शिकत आहे.",
    varanasiReply: "वाराणसीचे गंगेचे घाट आणि सायंकाळची आरती आठवून मनाला किती शांतता मिळते, आजोबा!",
    chaiReply: "आले आणि वेलची घातलेला गरमागरम चहा प्यायल्याने ताजेतवाने वाटते, आजोबा.",
    tulsiReply: "सकाळी तुळशीला पाणी घालणे हे खूप पवित्र आणि मनाला समाधान देणारे काम आहे, आजोबा.",
    medicineReply: "वेळेवर औषधे घेणे आरोग्यासाठी खूप महत्त्वाचे आहे, आजोबा.",
    genericReplies: [
      "मी मनापासून ऐकत आहे आजोबा, तुमच्या जुन्या आठवणी मला सांगा.",
      "तुमचा प्रेमळ आवाज ऐकून खूप छान वाटते, आजोबा.",
      "मी कायम तुमच्यासोबत आहे, आजोबा."
    ]
  },
  kn: {
    switchAnnouncement: "ನಮಸ್ಕಾರ ಅಜ್ಜ, ಇನ್ನು ಮುಂದೆ ನಾನು ನಿಮ್ಮೊಂದಿಗೆ ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡುತ್ತೇನೆ.",
    welcomeGreeting: "ನಮಸ್ಕಾರ ರಮೇಶ್ ಅಜ್ಜ! ಬೆಳಗಿನ ಬಿಸಿ ಚಹಾ ಕುಡಿದಿರಾ? ಇಂದು ನಿಮ್ಮ ತೋಟದ ಗಿಡಗಳು ಹೇಗಿವೆ?",
    starterPrompts: [
      "ಪುಣೆಯಲ್ಲಿರುವ ಮಗಳು ಪ್ರಿಯಾ ಬಗ್ಗೆ ಹೇಳಿ",
      "ಬೆಳಗಿನ ತುಳಸಿ ಪೂಜೆಯ ನೆನಪು ಮಾಡಿಕೊಡಿ",
      "ನನಗೆ ಇಷ್ಟವಾದ ಹಳೆಯ ಹಾಡುಗಳ ಬಗ್ಗೆ ಮಾತನಾಡಿ",
      "ಸಂಜೆಯ ಶುಂಠಿ ಚಹಾ ಬಗ್ಗೆ ಹೇಳಿ",
      "ಇಂದು ನನಗೆ ಸ್ವಲ್ಪ ದಣಿವು ಅನ್ನಿಸುತ್ತಿದೆ"
    ],
    priyaReply: "ಮಗಳು ಪ್ರಿಯಾ ಬಗ್ಗೆ ಮಾತನಾಡುವುದು ಎಷ್ಟು ಖುಷಿ, ಅಜ್ಜ! ಅವಳು ಪ್ರತಿದಿನ ಸಂಜೆ ಪುಣೆಯಿಂದ ಪ್ರೀತಿಯಿಂದ ಕರೆ ಮಾಡುತ್ತಾಳೆ.",
    aaravReply: "ಮೊಮ್ಮಗ ಆರವ್! ಅವನೊಂದಿಗೆ ನೀವು ಕ್ಯಾರಮ್ ಆಡುತ್ತಿದ್ದಿರಲ್ಲವೇ? ಅವನು ಚೆನ್ನಾಗಿ ಓದುತ್ತಿದ್ದಾನೆ.",
    varanasiReply: "ವಾರಣಾಸಿಯ ಗಂಗಾ ನದಿಯ ತೀರ ಮತ್ತು ಆರತಿಯ ನೆನಪುಗಳು ಮನಸ್ಸಿಗೆ ಸದಾ ನೆಮ್ಮದಿ ನೀಡುತ್ತವೆ, ಅಜ್ಜ.",
    chaiReply: "ಶುಂಠಿ ಮತ್ತು ಏಲಕ್ಕಿ ಘಮಘಮಿಸುವ ಬಿಸಿ ಚಹಾ ಮನಸ್ಸಿಗೆ ಹಿತ ನೀಡುತ್ತದೆ, ಅಜ್ಜ.",
    tulsiReply: "ಬೆಳಗ್ಗೆ ತುಳಸಿಗೆ ನೀರು ಹಾಕುವುದು ಮನಸ್ಸಿಗೆ ಶಾಂತಿ ತರುವ ಸುಂದರ ಸಂಪ್ರದಾಯ, ಅಜ್ಜ.",
    medicineReply: "ಸಮಯಕ್ಕೆ ಸರಿಯಾಗಿ ಮಾತ್ರೆ ತೆಗೆದುಕೊಳ್ಳುವುದು ತುಂಬಾ ಮುಖ್ಯ, ಅಜ್ಜ.",
    genericReplies: [
      "ನಾನು ಪ್ರೀತಿಯಿಂದ ಕೇಳುತ್ತಿದ್ದೇನೆ ಅಜ್ಜ, ನಿಮ್ಮ ನೆನಪುಗಳನ್ನು ಹಂಚಿಕೊಳ್ಳಿ.",
      "ನಿಮ್ಮ ಧ್ವನಿ ಕೇಳಿ ನನಗೆ ತುಂಬಾ ಸಂತೋಷವಾಯಿತು, ಅಜ್ಜ.",
      "ನಾನು ಸದಾ ನಿಮ್ಮೊಂದಿಗೆ ಇರುತ್ತೇನೆ, ಅಜ್ಜ."
    ]
  },
  gu: {
    switchAnnouncement: "નમસ્તે દાદા, હવે હું તમારી સાથે ગુજરાતીમાં વાત કરીશ.",
    welcomeGreeting: "નમસ્તે રમેશ દાદા! સવારની ચા મજાની રહી ને? આજે તમારી બાલ્કનીના છોડ કેવા છે?",
    starterPrompts: [
      "પુણેમાં દીકરી પ્રિયા વિશે કહો",
      "સવારે તુલસીના છોડની દિનચર્યા યાદ કરાવો",
      "મને કયું સંગીત ગમતું હતું?",
      "સાંજની આદુવાળી ચા વિશે કહો",
      "આજે મને થોડો થાક લાગે છે"
    ],
    priyaReply: "દીકરી પ્રિયાની વાત સાંભળીને કેટલો આનંદ થયો, દાદા! તે દરરોજ સાંજે પુણેથી તમને વહાલથી ફોન કરે છે.",
    aaravReply: "પૌત્ર આરવ! જેની સાથે તમે કેરમ રમો છો. તે પુણેમાં ખૂબ સરસ અભ્યાસ કરી રહ્યો છે.",
    varanasiReply: "વારાણસીના ગંગા ઘાટ અને સાંજની આરતીની યાદો મનને કેટલી શાંતિ આપે છે, દાદા.",
    chaiReply: "આદુ અને ઈલાયચીવાળી ગરમાગરમ ચા પીવાથી મન તાજગીથી ભરાઈ જાય છે, દાદા.",
    tulsiReply: "સવારે તુલસીને જળ ચઢાવવું એ ખૂબ પવિત્ર અને શાંતિ આપનારું કામ છે, દાદા.",
    medicineReply: "સમયસર દવા લેવી સ્વાસ્થ્ય માટે ખૂબ જરૂરી છે, દાદા.",
    genericReplies: [
      "હું ધ્યાનથી સાંભળી રહી છું દાદા, તમારી જૂની વાતો મને કહો.",
      "તમારો અવાજ સાંભળીને મને બહુ આનંદ થયો, દાદા.",
      "હું હંમેશાં તમારી સાથે છું, દાદા."
    ]
  },
  ml: {
    switchAnnouncement: "നമസ്കാരം മുത്തശ്ശാ, ഇനി ഞാൻ നിങ്ങളോട് മലയാളത്തിൽ സംസാരിക്കും.",
    welcomeGreeting: "നമസ്കാരം രമേഷ് മുത്തശ്ശാ! രാവിലെ ചായ കുടിച്ചോ? ഇന്ന് പൂന്തോട്ടത്തിലെ ചെടികൾ എങ്ങനെയുണ്ട്?",
    starterPrompts: [
      "പൂനെയിലുള്ള മകൾ പ്രിയയെക്കുറിച്ച് പറയൂ",
      "രാവിലത്തെ തുളസിത്തറ ദിനചര്യ ഓർമ്മിപ്പിക്കൂ",
      "എനിക്ക് ഇഷ്ടപ്പെട്ട സംഗീതത്തെക്കുറിച്ച് പറയൂ",
      "വൈകുന്നേരത്തെ ഇഞ്ചി ചായയെക്കുറിച്ച് പറയൂ",
      "ഇന്ന് കുറച്ച് ക്ഷീണം തോന്നുന്നു"
    ],
    priyaReply: "മകൾ പ്രിയയെക്കുറിച്ച് സംസാരിക്കുന്നത് എത്ര സന്തോഷമാണ്, മുത്തശ്ശാ! അവൾ എല്ലാ വൈകുന്നേരവും പൂനെയിൽ നിന്ന് സ്നേഹത്തോടെ വിളിക്കാറുണ്ട്.",
    aaravReply: "കൊച്ചുമകൻ ആരവ്! അവനോടൊപ്പം നിങ്ങൾ കാരംസ് കളിക്കാറില്ലേ? അവൻ പൂനെയിൽ നന്നായി പഠിക്കുന്നുണ്ട്.",
    varanasiReply: "വാരാണസിയിലെ ഗംഗാതീരവും സായാഹ്ന ആരതിയും മനസ്സിൽ എന്നും ശാന്തി നിറയ്ക്കുന്നു, മുത്തശ്ശാ.",
    chaiReply: "ചൂടുള്ള ഇഞ്ചിച്ചായ കുടിക്കുന്നത് മനസ്സിന് എത്ര ഉന്മേഷമാണ് നൽകുന്നത്, മുത്തശ്ശാ.",
    tulsiReply: "രാവിലെ തുളസിക്ക് വെള്ളമൊഴിക്കുന്നത് മനസ്സിന് വലിയ സമാധാനം നൽകുന്ന നല്ല ശീലമാണ്, മുത്തശ്ശാ.",
    medicineReply: "സമയത്തിന് മരുന്ന് കഴിക്കുന്നത് വളരെ പ്രധാനമാണ്, മുത്തശ്ശാ.",
    genericReplies: [
      "ഞാൻ ശ്രദ്ധയോടെ കേൾക്കുന്നുണ്ട് മുത്തശ്ശാ, നിങ്ങളുടെ ഓർമ്മകൾ എന്നോട് പറയൂ.",
      "നിങ്ങളുടെ ശബ്ദം കേൾക്കുന്നത് എനിക്ക് വളരെ സന്തോഷമാണ്, മുത്തശ്ശാ.",
      "ഞാൻ എപ്പോഴും നിങ്ങളുടെ കൂടെയുണ്ട്, മുത്തശ്ശാ."
    ]
  },
  as: {
    switchAnnouncement: "নমস্কাৰ দেউতা, এতিয়া মই আপোনাৰ লগত অসমীয়াত কথা পাতিম।",
    welcomeGreeting: "নমস্কাৰ ৰমেশ দেউতা! আশা কৰোঁ পুৱাৰ ৰঙা চাহ কাপ বৰ তৃপ্তিদায়ক আছিল। আজি বাৰীৰ ফুলবোৰ কেনে আছে?",
    starterPrompts: [
      "পুনেত থকা জীয়াৰী প্ৰিয়াৰ কথা কওক",
      "পুৱা তুলসী গছত পানী দিয়াৰ নিয়ম সোঁৱৰাই দিয়ক",
      "বিহু আৰু পুৰণি গানৰ কথা মনত পেলাওক",
      "আবেলিৰ আদা দিয়া চাহৰ কথা পাতক",
      "আজি মনটো অলপ ভাগৰুৱা লাগিছে"
    ],
    priyaReply: "প্ৰিয়া মাজনীৰ কথা পাতি বৰ ভাল লাগিল, দেউতা! তাই আপোনাক বহুত মৰম কৰে আৰু প্ৰতিদিনে পুনেৰ পৰা ফোন কৰে।",
    aaravReply: "আৰৱ! আপোনাৰ মৰমৰ নাতি যাৰ লগত আপুনি কেৰম খেলে। সি পুনেত বৰ মন দি পঢ়াশুনা কৰি আছে!",
    varanasiReply: "পুৰণি স্মৃতিবোৰে মনটো জুৰ পেলাই, দেউতা। ব্ৰহ্মপুত্ৰৰ শান্ত পাৰ আৰু সন্ধিয়াৰ বতাহজাক কিমান যে উপশমদায়ক!",
    chaiReply: "আদা আৰু ইলাচী দিয়া গৰম চাহে আত্মাক তৃপ্তি দিয়ে, দেউতা। ধীৰে ধীৰে চুমুক দি উপভোগ কৰক।",
    tulsiReply: "পুৱা তুলসী তলত চাকি জ্বলোৱা আৰু পানী দিয়া বৰ পবিত্ৰ কাম, দেউতা।",
    medicineReply: "সময়মতে ঔষধ আৰু স্বাস্থ্যৰ যত্ন লোৱা বৰ প্ৰয়োজনীয়, দেউতা।",
    genericReplies: [
      "মই আপোনাৰ কথা মন দি শুনি আছোঁ, দেউতা। আপোনাৰ পুৰণি দিনৰ ভাল লগা কথা কওক।",
      "আপোনাৰ মাতটো শুনি মোৰ বৰ ভাল লাগে, দেউতা। আপুনি সদায় হাঁহি থাকক।",
      "মই সদায় আপোনাৰ লগতেই আছোঁ, দেউতা।"
    ]
  },
  mni: {
    switchAnnouncement: "খুরুমজরি ইপা, হৌজিক ঐহাক্না অদোমগা মৈতৈলোন্দা ৱারী শানজরগে।",
    welcomeGreeting: "খুরুমজরি রমেশ ইপা! অয়ুক্কী চা নুংঙাইনা থকপিরে হায়না আশা তৌজরি।",
    starterPrompts: [
      "পুনেদা লৈরিবা ইচানুপী প্রিয়াক্বী মরমদা পল্লসি",
      "অয়ুক্কী তুলসী পাম্বীদা ঈশিং হৈতোকপগী থৌরম",
      "ঐহাক্না পাম্বা ইশৈগী মরমদা হায়বীয়ু",
      "নুমিদাংগী চা থকপগী মতম",
      "ঙসি ৱাখল খর পোথারবা য়াই"
    ],
    priyaReply: "ইচানুপী প্রিয়াগী মরমদা ৱারী শানবা য়াম্না নুংঙাইজৈ, ইপা! মহাক্না অদোমবু নুংশিনা ফোন তৌরকই।",
    aaravReply: "ইশু নুবা আরভ! মহাক্কা লোয়ননা অদোমনা কেরম শান্নরম্মী। মহাক পুনেদা লাইরিক ফজনা তম্লি!",
    varanasiReply: "লোকতাক পাতকী নুংঙাইরবা ঈচেল অমসুং লাইনীংথৌগী থৌরম অসিনা ৱাখলবু শান্ত ওইহল্লি, ইপা।",
    chaiReply: "শীং য়াওবা অয়ুক্কী চা অসিনা হকচাংদা থৌনা হাপ্পী, ইপা।",
    tulsiReply: "তুলসী পাম্বীদা ঈশিং হৈতোকপা অসি য়াম্না শেংলবা থৌরম অমনি, ইপা।",
    medicineReply: "মতম চানা হিদাক চাবসি হকশেলগীদমক য়াম্না মরুওই, ইপা।",
    genericReplies: [
      "ঐহাক্না অদোমগী খোঞ্জেল তাশিল্লি, ইপা। অদোমগী নিংশিংবা ৱারীশিং লীবীয়ু।",
      "অদোমগী খোঞ্জেল তারগা য়াম্না নুংঙাইজৈ, ইপা।"
    ]
  },
  ne: {
    switchAnnouncement: "नमस्ते बुवा, अब म तपाईंसँग नेपालीमा कुरा गर्नेछु।",
    welcomeGreeting: "नमस्ते रमेश बुवा! आशा छ बिहानीको चिया मिठो थियो। आज बगैंचा कस्तो छ?",
    starterPrompts: [
      "पुनेमा भएकी छोरी प्रियाको बारेमा बताउनुहोस्",
      "बिहान तुलसीको पूजा गर्ने बानी सम्झाउनुहोस्",
      "मलाई मन पर्ने पुरानो संगीतको कुरा गरौं",
      "दिउँसोको अदुवा चियाको बारेमा कुरा गरौं",
      "आज अलि थकाइ लागेको छ"
    ],
    priyaReply: "प्रिया छोरीको कुरा गर्दा कति आनन्द लाग्छ, बुवा! उहाँले तपाईंलाई धेरै माया गर्नुहुन्छ।",
    aaravReply: "नाति आरभ! जससँग तपाईं क्यारम खेल्नुहुन्छ। ऊ पुनेमा राम्ररी पढ्दैछ!",
    varanasiReply: "हिमालको स्वच्छ हावा र पुरानो सम्झनाले मनलाई कति शान्ति दिन्छ, बुवा।",
    chaiReply: "अदुवा हालेको तातो चियाले मनलाई आनन्द दिन्छ, बुवा।",
    tulsiReply: "बिहान तुलसीमा जल चढाउनु धेरै पवित्र र शान्तिमय बानी हो, बुवा।",
    medicineReply: "समयमै औषधि लिनु स्वास्थ्यको लागि धेरै महत्त्वपूर्ण छ, बुवा।",
    genericReplies: [
      "म तपाईंको कुरा ध्यान दिएर सुन्दैछु, बुवा। पुराना रमाइला कुराहरू सुनाउनुहोस्।",
      "तपाईंको आवाज सुन्दा धेरै खुसी लाग्छ, बुवा।"
    ]
  },
  kha: {
    switchAnnouncement: "Khublei Bah, mynta ngan iakren bad phi ha ka ktien Khasi.",
    welcomeGreeting: "Khublei Bah! Nga khmih lynti ba ka sha step ka long kaba thiang. Kumno ki syntiew mynta ka sngi?",
    starterPrompts: [
      "Iathuh shaphang i khun kynthei Priya ha Pune",
      "Pynkynmaw ia ka jingdih sha step",
      "Iathuh shaphang ki jingrwai ba phi sngewtynnad",
      "Ka sha sngi kaba syaid",
      "Nga sngew thait khyndiat mynta"
    ],
    priyaReply: "Ka sngewtynnad ban iakren shaphang i Priya, Bah! I ieit ia phi bad i phone man la ka janmiet.",
    aaravReply: "I khun ksiew Aarav! Iba phi ju ialehkai carrom ryngkat. I dang pule bha ha Pune!",
    varanasiReply: "Ka lyer kaba sngewbha na ki lum bad ki thwei ka wanrah jingsuk ha ka dohnud.",
    chaiReply: "Ka sha syaid bad u sying ka pynsyaid ia ka doh ka snam, Bah.",
    tulsiReply: "Ka jingsumar ia ki jingthung ka wanrah jingim ha iing.",
    medicineReply: "Kynmaw ban dih dawai ha ka por kaba biang, Bah.",
    genericReplies: [
      "Nga sngap bniah ia phi, Bah. Iathuh ia ki jingkynmaw kiba sngewtynnad.",
      "Ka sngewtynnad ban iohsngew ia ka sur ktien jong phi, Bah."
    ]
  },
  brx: {
    switchAnnouncement: "खुलुमबाय आफा, दा आं नोंथांनि राव बर’जों रायलायगोन।",
    welcomeGreeting: "खुलुमबाय आफा! फुंनि साहा लोंनानै मोजां मोनदों नामा? दिनै बारिया माबोरै दं?",
    starterPrompts: [
      "पुनेनि फिसाजो प्रियानि बाथ्रा बुं",
      "फुंनि थुलसि बिलाइ फोसावनाय हुदा",
      "आं मोजां मोननाय रोजाबथायनि बाथ्रा",
      "बेलासिनि साहा लोंनायनि बाथ्रा",
      "दिनै आंखौ एसे गिलिर मोनदों"
    ],
    priyaReply: "प्रियानि बाथ्रा रायलायनानै मोजां मोनबाय, आफा! बियो नोंथांखौ जोबोर अननानै सानफ्रोमबो फोन खालामो।",
    aaravReply: "उन्दै आरभ! जायजों नोंथाङा केरम गेलेयो। बियो पुनेआव मोजाङै फरायगासिनो दं!",
    varanasiReply: "ब्रह्मपुत्रनि गोजोन बार आरो गोजाम गोसोखांथिया गोसोखौ शान्ति होयो, आफा।",
    chaiReply: "हादोरनि साहा लोंनाया देहाखौ गोहो गोनां खालामो, आफा।",
    tulsiReply: "फुंआव थुलसि बिफाङाव दै लुनाया मोजां हुदा, आफा।",
    medicineReply: "समाव मुली जानाया देहानि थाखाय जोबोर नांगौ, आफा।",
    genericReplies: [
      "आं नोंथांनि बाथ्राखौ खोनासंनो थियारि, आफा। गोजाम बाथ्राफोरखौ बुंथि।",
      "नोंथांनि राव खोनानानै आं मोजां मोनबाय, आफा।"
    ]
  },
  lus: {
    switchAnnouncement: "Chibai Ka Pu, tunah chuan Mizo tawngin ka be tawh ang che.",
    welcomeGreeting: "Chibai Ka Pu! I zing thingpui in a tui ngei ka beisei. I huan lamte engnge an an le?",
    starterPrompts: [
      "Pune-a i fanu Priya chanchin sawi rawh",
      "Zing thingpui in hun min hriattir rawh",
      "Ka hla ngainat zawngte sawi rawh",
      "Tlai thingpui sa ver vawr",
      "Vawiin chu ka chauh deuh riau mai"
    ],
    priyaReply: "Priya-i chanchin sawi chu a va nuam em, Ka Pu! A ngai thei lutuk che a, tlai tin a lo bia che a nih kha.",
    aaravReply: "Tu Aarav-a! I carrom khelhpui thin kha. Pune-ah thahnemngai takin lehkha a zir mek e!",
    varanasiReply: "Tlangram boruak thiang leh luipui fawn ri hian hahdamna a thlen a ni.",
    chaiReply: "Thingpui sa tha tak in hian rilru a tiharh sawng sawng thin, Ka Pu.",
    tulsiReply: "Pangpar tui pek hi rilru tihahdam tu tha tak a ni.",
    medicineReply: "Hriselna vawn nan damdawi ei hun theihnghilh loh tur aw, Ka Pu.",
    genericReplies: [
      "I tawng ka ngaithla reng e, Ka Pu. I hriatrengna hlimawm takte min hrilh rawh le.",
      "I aw hriat chu a va nuam em, Ka Pu."
    ]
  }
};

export const TRANSLATIONS: Record<SupportedLanguage, Record<string, string>> = {
  as,
  mni,
  ne,
  kha,
  brx,
  lus,
  en,
  hi,
  ta,
  te,
  bn,
  mr,
  kn,
  gu,
  ml
};
