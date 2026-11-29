import { SupportedLanguage } from '../types/sneha';

export interface LocalizedStoryContent {
  title: string;
  regionHint: string;
  narrative: string;
  questions: {
    question: string;
    options: string[];
    correctIndex?: number;
    explanation: string;
  }[];
}

export interface CulturalStory {
  id: string;
  title: string;
  regionHint: string;
  narrative: string;
  questions: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
  translations?: Partial<Record<SupportedLanguage, LocalizedStoryContent>>;
}

export function getLocalizedStory(story: CulturalStory, lang: SupportedLanguage): CulturalStory {
  if (lang === 'en' || !story.translations || !story.translations[lang]) {
    return story;
  }
  const t = story.translations[lang]!;
  return {
    ...story,
    title: t.title || story.title,
    regionHint: t.regionHint || story.regionHint,
    narrative: t.narrative || story.narrative,
    questions: story.questions.map((baseQ, idx) => {
      const transQ = t.questions?.[idx];
      if (!transQ) return baseQ;
      return {
        ...baseQ,
        question: transQ.question || baseQ.question,
        options: transQ.options && transQ.options.length ? transQ.options : baseQ.options,
        explanation: transQ.explanation || baseQ.explanation,
      };
    })
  };
}

export const CULTURAL_STORIES: CulturalStory[] = [
  {
    id: 'story-ne-bihu',
    title: 'Rongali Bihu and the Blooming Kopou Phool',
    regionHint: 'Assam & North East Spring Celebration',
    narrative: `In the fresh spring month of Bohag, the melodious sound of the Dhol, Pepa made of buffalo horn, and Gogona echoed through the green tea gardens of Assam. Grandmother wore her cream-colored golden Muga silk Mekhela Sador, intricately woven with red motifs. On the courtyard table, she laid out steaming hot Til Pitha, crispy Ghila Pitha, and thick fresh curd served with soft Bora Saul sticky rice and sweet liquid sugarcane jaggery. The family gathered joyfully under the flowering orchid trees to welcome the harvest and exchange embroidered Bihuwan gamochas with utmost respect.`,
    questions: [
      {
        question: 'What sweet traditional delicacy did grandmother prepare with jaggery and curd?',
        options: ['Til Pitha and Bora Saul sticky rice', 'Gulab Jamun', 'Mysore Pak', 'Besan Ladoo'],
        correctIndex: 0,
        explanation: 'Grandmother prepared Til Pitha and Bora Saul with fresh curd and jaggery.'
      },
      {
        question: 'What special traditional musical instrument was played during the dance?',
        options: ['Violin', 'Pepa made of buffalo horn', 'Harmonium', 'Electric guitar'],
        correctIndex: 1,
        explanation: 'The Pepa, crafted from buffalo horn, created the signature Bihu melody.'
      }
    ],
    translations: {
      hi: {
        title: 'रोंगाली बिहू और खिलता कपौ फूल',
        regionHint: 'असम और पूर्वोत्तर का वसंत उत्सव',
        narrative: 'बोहाग के सुहाने वसंत के महीने में, असम के हरे-भरे चाय के बागानों में ढोल, भैंस के सींग से बनी पेपा और गोगोना की मधुर तान गूंज रही थी। दादी ने लाल कसीदाकारी वाली सुनहरी मूँगा रेशम की मेखेला चादर पहनी थी। आँगन में मेज पर गरमा-गरम तिल पीठा, कुरकुरी घीला पीठा, ताज़ा दही, कोमल बोरा साउल और मीठा गुड़ सजा हुआ था। पूरा परिवार नई फसल का स्वागत करने और आदरपूर्वक बिहुवान गमोसा भेंट करने के लिए खुशी से एकत्र हुआ था।',
        questions: [
          {
            question: 'दादी ने गुड़ और दही के साथ कौन सा पारंपरिक मीठा व्यंजन बनाया था?',
            options: ['तिल पीठा और बोरा साउल', 'गुलाब जामुन', 'मैसूर पाक', 'बेसन का लड्डू'],
            explanation: 'दादी ने ताज़ा दही और गुड़ के साथ तिल पीठा और बोरा साउल तैयार किया था।'
          },
          {
            question: 'बिहू नृत्य के दौरान कौन सा खास पारंपरिक वाद्ययंत्र बजाया गया था?',
            options: ['वायलिन', 'भैंस के सींग से बनी पेपा', 'हारमोनियम', 'इलेक्ट्रिक गिटार'],
            explanation: 'भैंस के सींग से बनी पेपा ने बिहू की सुरीली धुन बिखेरी।'
          }
        ]
      },
      as: {
        title: 'ৰঙালী বিহু আৰু ফুলা কপৌ ফুল',
        regionHint: 'অসমৰ বসন্তকালীন আনন্দ উৎসৱ',
        narrative: 'ব’হাগৰ ন-বতাহৰ লগে লগে অসমৰ সেউজ চাহ বাগিচাৰ মাজত ঢোল, ম’হৰ শিঙৰ পেঁপা আৰু গগনাৰ মিঠা সুৰ বাজি উঠিল। ককা আৰু আইতাই ৰঙা ফুলেৰে বুটা বচা মুগাৰ সাজ পিন্ধিছিল। চোতালৰ মেজত সজোৱা আছিল গৰম তিল পিঠা, ঘিলা পিঠা, বৰা চাউল, কোমল সান্দহ আৰু খাঁটি ম’হৰ দৈৰ সৈতে গুৰ। পৰিয়ালৰ সকলোৱে অতি শ্ৰদ্ধাৰে বিহুৱান গামোচা যাচি নতুন বছৰটোক আদৰণি জনাইছিল।',
        questions: [
          {
            question: 'আইতাই গুৰ আৰু দৈৰ সৈতে কি পৰম্পৰাগত খাদ্য সজাই দিছিল?',
            options: ['তিল পিঠা আৰু বৰা চাউল', 'গুলাব জামুন', 'লাড়ু', 'মিঠাই'],
            explanation: 'আইতাই সতেজ দৈ আৰু গুৰৰ সৈতে তিল পিঠা আৰু বৰা চাউল সজাই দিছিল।'
          },
          {
            question: 'বিহু নৃত্যৰ সময়ত কি বিশেষ পৰম্পৰাগত বাদ্যযন্ত্ৰ বজোৱা হৈছিল?',
            options: ['ভায়লিন', 'ম’হৰ শিঙৰ পেঁপা', 'হাৰ্মোনিয়াম', 'গীটাৰ'],
            explanation: 'ম’হৰ শিঙৰ পেঁপাই বিহুৰ মূল সুৰ সৃষ্টি কৰিছিল।'
          }
        ]
      },
      lus: {
        title: 'Rongali Bihu leh Kopou Pangpar Mawi',
        regionHint: 'Assam Thlasik Kut Ropui',
        narrative: 'Bohag thla thiang takah Assam thingpui huan mawi tak karah Dhol leh Pepa ri mawi tak a thangkhawk a. Pi chuan Muga puan mawi tak sinin, buh thar lawmna Til Pitha leh thlum tui tak a buatsaih a. Chhungkua zawng zawng chu hlim takin an inhmuhkhawm a ni.',
        questions: [
          {
            question: 'Pi khan eng eitur tui tak nge a buatsaih?',
            options: ['Til Pitha leh Bora Saul', 'Gulab Jamun', 'Mysore Pak', 'Ladoo'],
            explanation: 'Pi chuan Til Pitha leh Bora Saul tui tak a buatsaih a ni.'
          },
          {
            question: 'Eng hmanlai rimawi nge an tum?',
            options: ['Violin', 'Pepa (Khuang)', 'Harmonium', 'Guitar'],
            explanation: 'Pepa ri mawi tak chu Bihu lamah an tum a ni.'
          }
        ]
      }
    }
  },
  {
    id: 'story-ne-tea',
    title: 'Morning in the Misty Assam Tea Garden',
    regionHint: 'Brahmaputra Valley Morning Walk',
    narrative: `Early at 6:30 AM, as gentle white fog lifted from the green tea bushes of Jorhat, grandfather walked along the red dirt pathway with his walking stick. Women in colorful scarves were gently plucking the fresh two leaves and a bud into woven bamboo baskets on their backs. The air smelled of clean morning dew, wet soil, and fresh crushed tea leaves. Arriving at the small wooden bungalow veranda, a steaming hot cup of second-flush Assam orthodox tea was waiting with hot roasted gram.`,
    questions: [
      {
        question: 'What were the tea plucking workers carrying on their backs?',
        options: ['Steel containers', 'Woven bamboo baskets', 'Plastic buckets', 'Cloth bags'],
        correctIndex: 1,
        explanation: 'Workers carried traditional woven bamboo baskets on their backs.'
      },
      {
        question: 'What were the workers plucking from each bush?',
        options: ['Only the hard stems', 'Two leaves and a bud', 'Roots and flowers', 'Old fallen leaves'],
        correctIndex: 1,
        explanation: 'They carefully plucked two leaves and a fresh tender bud.'
      }
    ],
    translations: {
      hi: {
        title: 'असम के चाय बागान की खुशनुमा सुबह',
        regionHint: 'जोरहाट की प्रभात स्मृति',
        narrative: 'सुबह ठीक 6:30 बजे, जब जोरहाट की हरी चाय की झाड़ियों से हल्का सफ़ेद कोहरा छंट रहा था, दादाजी अपनी छड़ी लेकर लाल पगडंडी पर टहल रहे थे। रंग-बिरंगे स्कार्फ पहने महिलाएँ अपनी पीठ पर बंधी बाँस की टोकरियों में नाज़ुक दो पत्तियां और एक कली चुन रही थीं। हवा में ताज़ा ओस, गीली मिट्टी और चाय की पत्तियों की भीनी महक थी। छोटे लकड़ी के बंगले के बरामदे में गरमा-गरम कड़क चाय और भुने हुए चने उनका इंतज़ार कर रहे थे।',
        questions: [
          {
            question: 'चाय चुनने वाली महिलाएँ अपनी पीठ पर क्या ले जा रही थीं?',
            options: ['स्टील के बर्तन', 'बाँस की बुनी टोकरियाँ', 'प्लास्टिक की बाल्टियाँ', 'कपड़े के थैले'],
            explanation: 'महिलाएँ पारंपरिक बाँस की टोकरियों में चाय चुन रही थीं।'
          },
          {
            question: 'महिलाएँ चाय की झाड़ियों से क्या चुन रही थीं?',
            options: ['केवल सख्त टहनियाँ', 'दो पत्तियां और एक कली', 'जड़ें और फूल', 'पुराने सूखे पत्ते'],
            explanation: 'वे सावधानीपूर्वक दो कोमल पत्तियां और एक कली चुन रही थीं।'
          }
        ]
      },
      as: {
        title: 'কুঁৱলী ফালি যোৰহাটৰ চাহ বাগিচাত ৰাতিপুৱা',
        regionHint: 'ব্ৰহ্মপুত্ৰ উপত্যকাৰ প্ৰভাতী স্মৃতি',
        narrative: 'ৰাতিপুৱা ঠিক ৬:৩০ বজাত যোৰহাটৰ সেউজীয়া চাহ গছৰ ওপৰৰ পৰা কুঁৱলী আঁতৰিবলৈ ধৰোঁতে ককাই লাঠি লৈ ৰঙা মাটিৰ আলিয়েদি খোজ কাঢ়িছিল। পিঠিত বাঁহৰ পাচি লৈ মহিলাসকলে অতি মৰমেৰে দুটি পাত এটি কুঁহিপাত তুলিছিল। বতাহত সতেজ নিয়ৰ আৰু চাহ পাতৰ সুগন্ধ বিয়পি পৰিছিল। বাৰাণ্ডাত ককাৰ বাবে গৰম লাল চাহ আৰু ভজা বুট ৰখা হৈছিল।',
        questions: [
          {
            question: 'চাহ তোলা মহিলাসকলে পিঠিত কি লৈছিল?',
            options: ['ষ্টিলৰ বাল্টি', 'বাঁহৰ পাচি (খৰাহী)', 'প্লাষ্টিকৰ বেগ', 'কাপোৰৰ মোনা'],
            explanation: 'মহিলাসকলে পৰম্পৰাগত বাঁহৰ পাচি পিঠিত বান্ধি চাহ তুলিছিল।'
          },
          {
            question: 'মহিলাসকলে চাহ গছৰ পৰা কি ছিঙিছিল?',
            options: ['ডাঙৰ ডাল', 'দুটি পাত এটি কুঁহি', 'ফুল আৰু শিপা', 'শুকান পাত'],
            explanation: 'তেওঁলোকে অতি যতনেৰে দুটি পাত আৰু এটি কুঁহি তুলিছিল।'
          }
        ]
      },
      lus: {
        title: 'Assam Thingpui Huan Zing Boruak Thiang',
        regionHint: 'Thingpui Huan Zing Thli',
        narrative: 'Zing dar 6:30 ah Jorhat thingpui huan hring mawi takah pu chu tiang hawlin a kal a. Hmeichhe rualte chuan hnam thil thiam takin thingpui hnah no tak an lo thliar a. In chhungah thingpui sa tha tak leh chhang thlum an lo chhawp sak bawk a ni.',
        questions: [
          {
            question: 'Thingpui lo thliahtute khan engnge an ah?',
            options: ['Thir thleng', 'Mau thil thiam bawm', 'Bucket', 'Bag'],
            explanation: 'Mau thil thiam bawm an hnungah an bat a ni.'
          },
          {
            question: 'Thingpui huan atangin engnge an thliah?',
            options: ['Thingzar', 'Hnah no pahnih leh chuktuah', 'A zung', 'Hnah ro'],
            explanation: 'Hnah no pahnih leh chuktuah an thliar a ni.'
          }
        ]
      }
    }
  },
  {
    id: 'story-ne-mizo',
    title: 'Chapchar Kut and the Rhythm of the Bamboo Dance',
    regionHint: 'Mizoram Heritage Festival',
    narrative: `Under the clear blue skies of Aizawl, the village gathered for Chapchar Kut after clearing the forest slopes. Young men sat in rows clapping smooth bamboo poles in steady rhythmic beats, while young dancers stepped gracefully in and out in the traditional Cheraw dance. Elders wore the colorful handwoven Puan textiles with black, red, and white bands, sharing stories of past harvest journeys and tasting freshly prepared local corn dishes.`,
    questions: [
      {
        question: 'What festival was the village celebrating in the hills?',
        options: ['Chapchar Kut', 'Carnival', 'New Year fireworks', 'Desert festival'],
        correctIndex: 0,
        explanation: 'The community gathered joyously for Chapchar Kut.'
      },
      {
        question: 'What dance was performed with rhythmic bamboo poles?',
        options: ['Cheraw bamboo dance', 'Bhangra', 'Garba', 'Kathak'],
        correctIndex: 0,
        explanation: 'The famous Cheraw dance was performed between clapping bamboo poles.'
      }
    ],
    translations: {
      hi: {
        title: 'चापचार कुट और बाँस नृत्य की ताल',
        regionHint: 'मिज़ोरम का पारंपरिक उत्सव',
        narrative: 'आइजोल के नीले आसमान तले, जंगलों की कटाई के बाद पूरा गाँव चापचार कुट मनाने इकट्ठा हुआ। नौजवान लड़के कतार में बैठकर चिकने बाँसों को लयबद्ध ताल में थपथपा रहे थे, जबकि युवतियाँ पारंपरिक चेराव नृत्य में बाँसों के बीच कुशलता से कदम रख रही थीं। बुज़ुर्गों ने काले, लाल और सफ़ेद रंगों वाली पुआन पोशाक पहनी थी और पुरानी फसल की कहानियाँ सुनाते हुए ताज़े भुने भुट्टे का आनंद ले रहे थे।',
        questions: [
          {
            question: 'पहाड़ियों में गाँव वाले कौन सा त्योहार मना रहे थे?',
            options: ['चापचार कुट', 'कार्निवल', 'नए साल का जश्न', 'मरुस्थल उत्सव'],
            explanation: 'गाँव के सभी लोग चापचार कुट का उत्सव बड़े उत्साह से मना रहे थे।'
          },
          {
            question: 'बाँस की लयबद्ध ताल पर कौन सा प्रसिद्ध नृत्य किया जा रहा था?',
            options: ['चेराव बाँस नृत्य', 'भांगड़ा', 'गरबा', 'कथक'],
            explanation: 'बाँसों की थाप पर पारंपरिक चेराव नृत्य किया जा रहा था।'
          }
        ]
      },
      as: {
        title: 'চাপচাৰ কুট আৰু বাঁহ নৃত্যৰ সুৰ',
        regionHint: 'মিজোৰামৰ ঐতিহ্যবাহী উৎসৱ',
        narrative: 'আইজলৰ নীল আকাশৰ তলত চাপচাৰ কুট উপলক্ষে সমগ্ৰ গাঁওবাসী একত্ৰিত হৈছিল। ডেকা ল’ৰাবোৰে বাঁহৰ মাৰিৰে তাল বজাইছিল আৰু যুৱতীসকলে বিখ্যাত চেৰাও বাঁহ নৃত্য প্ৰদৰ্শন কৰিছিল। বয়োজ্যেষ্ঠসকলে পৰম্পৰাগত পুৱান বস্ত্ৰ পৰিধান কৰি পুৰণি স্মৃতি সোঁৱৰণ কৰি আনন্দত ভাগ লৈছিল।',
        questions: [
          {
            question: 'পাহাৰীয়া গাঁওখনত কি উৎসৱ উদযাপন কৰা হৈছিল?',
            options: ['চাপচাৰ কুট', 'কাৰ্নিভাল', 'নতুন বছৰৰ মেলা', 'মৰুভূমি উৎসৱ'],
            explanation: 'সকলোৱে একেলগে চাপচাৰ কুট উদযাপন কৰিছিল।'
          },
          {
            question: 'বাঁহৰ তালে তালে কি নৃত্য কৰা হৈছিল?',
            options: ['চেৰাও বাঁহ নৃত্য', 'ভাংৰা', 'বিহু', 'কথক'],
            explanation: 'বাঁহৰ মাৰিৰ তালে তালে চেৰাও নৃত্য পৰিৱেশন কৰা হৈছিল।'
          }
        ]
      },
      lus: {
        title: 'Chapchar Kut leh Cheraw Lâm Thawnthu',
        regionHint: 'Mizoram Kut Ropui',
        narrative: 'Aizawl khaw thlirna hmunah favang boruak thiang tak hnuaiiah khawtlang chu Chapchar Kut lawmin an pungkhawm a. Tlangvalte chu tlarin mau pum rem fel tak nen an in hawng a, nula rualte chuan Cheraw lâm mawi takin an lo lâm thung a. Upate chuan Puan chei mawi tak tak sinin, hmanlai thawnthu leh buh seng hun an sawi ho a ni.',
        questions: [
          {
            question: 'Khawtlangin tlang chhipah eng kut nge an lawm?',
            options: ['Chapchar Kut', 'Kumthar lawmna', 'Thlasik kut', 'Thlai thar kut'],
            explanation: 'Khawtlang chu hlim takin Chapchar Kut lawmin an pungkhawm a ni.'
          },
          {
            question: 'Mau nena lâm mawi tak kha eng lâm nge?',
            options: ['Cheraw lâm', 'Chheihlam', 'Solakia', 'Sarlamkai'],
            explanation: 'Cheraw lâm mawi tak chu mau rik karah an lâm a ni.'
          }
        ]
      }
    }
  },
  {
    id: 'story-1',
    title: 'The Sunday Afternoon Radio and Filter Coffee',
    regionHint: 'Nostalgic 1970s Memory',
    narrative: `Every Sunday afternoon at precisely 3:30 PM, the big Murphy wooden radio would be turned on in the veranda. The room filled with the warm, nostalgic voice of Ameen Sayani broadcasting the Binaca Geetmala countdown. Grandfather would sit in his cane easy chair while the aroma of freshly roasted chicory and filter coffee drifted in from the kitchen in small brass dabarah cups. Everyone would eagerly wait to hear which Lata Mangeshkar and Mohammed Rafi song reached the coveted number one spot.`,
    questions: [
      {
        question: 'What iconic radio show was playing on Sunday afternoon?',
        options: ['Binaca Geetmala', 'Hawa Mahal', 'Cricket Commentary', 'All India Radio News'],
        correctIndex: 0,
        explanation: 'Binaca Geetmala with Ameen Sayani was the beloved Sunday music countdown.'
      },
      {
        question: 'What refreshing beverage was being prepared in the kitchen?',
        options: ['Ginger Tea', 'Filter Coffee in brass cups', 'Sweet Lassi', 'Nimbu Paani'],
        correctIndex: 1,
        explanation: 'Freshly roasted filter coffee served in traditional brass dabarah cups.'
      },
      {
        question: 'What kind of chair was grandfather resting on?',
        options: ['Plastic chair', 'Cane easy chair in the veranda', 'Wooden dining bench', 'Rocking chair in the bedroom'],
        correctIndex: 1,
        explanation: 'Grandfather rested peacefully on the cane easy chair in the open veranda.'
      }
    ],
    translations: {
      hi: {
        title: 'रविवार की दोपहर का रेडियो और गरमा-गरम कॉफ़ी',
        regionHint: '1970 के दशक की पुरानी मधुर यादें',
        narrative: 'हर रविवार दोपहर ठीक 3:30 बजे, बरामदे में बड़ा सा मर्फी का लकड़ी का रेडियो चालू हो जाता था। कमरा अमीन सयानी की जानी-पहचानी आवाज़ और बिनाका गीतमाला के गानों से गूंज उठता था। दादाजी अपनी बेंत की आरामकुर्सी पर बैठते, और रसोई से पीतल के छोटे गिलासों में ताज़ा छनी हुई फ़िल्टर कॉफ़ी की भीनी-भीनी खुशबू आती थी। घर के सभी लोग बेसब्री से इंतज़ार करते थे कि इस हफ्ते लता मंगेशकर और मोहम्मद रफ़ी का कौन सा गीत नंबर एक पर रहेगा।',
        questions: [
          {
            question: 'रविवार की दोपहर को कौन सा मशहूर रेडियो कार्यक्रम चल रहा था?',
            options: ['बिनाका गीतमाला', 'हवा महल', 'क्रिकेट कमेंट्री', 'आकाशवाणी समाचार'],
            explanation: 'अमीन सयानी जी का बिनाका गीतमाला रविवार का सबसे पसंदीदा संगीत कार्यक्रम था।'
          },
          {
            question: 'रसोई में कौन सा ताज़ा पेय तैयार किया जा रहा था?',
            options: ['अदरक वाली चाय', 'पीतल के कपों में फ़िल्टर कॉफ़ी', 'मीठी लस्सी', 'नींबू पानी'],
            explanation: 'पीतल के पारंपरिक गिलासों में ताज़ा तैयार फ़िल्टर कॉफ़ी परोसी जा रही थी।'
          },
          {
            question: 'दादाजी किस कुर्सी पर आराम कर रहे थे?',
            options: ['प्लास्टिक की कुर्सी', 'बरामदे में बेंत की आरामकुर्सी', 'लकड़ी का बेंच', 'झूलने वाली कुर्सी'],
            explanation: 'दादाजी खुले बरामदे में बेंत की आरामकुर्सी पर सुकून से बैठे थे।'
          }
        ]
      },
      as: {
        title: 'দেওবাৰৰ ৰেডিঅ’ আৰু ফিল্টাৰ কফিৰ সুবাস',
        regionHint: 'পুৰণি সোণালী স্মৃতি',
        narrative: 'প্ৰতি দেওবাৰে বিয়লি ৩:৩০ বজাত বাৰাণ্ডাৰ কাঠেৰে তৈয়াৰী মাৰ্ফি ৰেডিঅ’টো বজাই দিয়া হৈছিল। কোঠাটো আমীন চায়ানীৰ চিনাকি কণ্ঠ আৰু বিনাকা গীতমালাৰ গীতেৰে মুখৰিত হৈছিল। ককাই বেতৰ আৰামী চকীত বহি পিতলৰ কাপত গৰম ফিল্টাৰ কফিৰ সোৱাদ লৈছিল। সকলোৱে আগ্ৰহেৰে অপেক্ষা কৰিছিল লতা মংগেশকাৰ আৰু মহম্মদ ৰফিৰ কোনটো গীত শীৰ্ষস্থানত থাকে।',
        questions: [
          {
            question: 'দেওবাৰে বিয়লি কি প্ৰসিদ্ধ ৰেডিঅ’ অনুষ্ঠান চলিছিল?',
            options: ['বিনাকা গীতমালা', 'হাওয়া মহল', 'ক্ৰিকেট কমেণ্ট্ৰী', 'বাতৰি'],
            explanation: 'আমীন চায়ানীৰ বিনাকা গীতমালা দেওবাৰৰ প্ৰিয় অনুষ্ঠান আছিল।'
          },
          {
            question: 'ৰান্ধনীঘৰত কি গৰম পানীয় প্ৰস্তুত কৰা হৈছিল?',
            options: ['গাখীৰ চাহ', 'পিতলৰ পাত্ৰত ফিল্টাৰ কফি', 'লাচী', 'নেমু পানী'],
            explanation: 'পৰম্পৰাগত পিতলৰ কাপত সতেজ ফিল্টাৰ কফি পৰিবেশন কৰা হৈছিল।'
          },
          {
            question: 'ককা কোনখন চকীত বহি জিৰণি লৈছিল?',
            options: ['প্লাষ্টিকৰ চকী', 'বাৰাণ্ডাত থকা বেতৰ আৰামী চকী', 'কাঠৰ মেজ', 'দুলনী চকী'],
            explanation: 'ককাই বাৰাণ্ডাৰ বেতৰ আৰামী চকীত বহি জিৰণি লৈছিল।'
          }
        ]
      },
      lus: {
        title: 'Pathianni Hnuai Radio leh Coffee Rimtui',
        regionHint: 'Hmanlai Hun Hriatrengna',
        narrative: 'Pathianni tlai dar 3:30 a piangin Murphy thing radio lian tak chu an herh nung ziah a. Ameen Sayani aw ngaihno bei tak chuan in chhung a luah khat a. Pu chu thuthleng sei ah thuin coffee rimtui tak a in a, Lata Mangeshkar hla tha ber hriat tumin an ngaithla thap thin.',
        questions: [
          {
            question: 'Pathianni tlai khan eng radio programme nge an ngaihthlak?',
            options: ['Binaca Geetmala', 'Hawa Mahal', 'Cricket', 'Chanchinthar'],
            explanation: 'Binaca Geetmala hla thlanna chu an ngaithla thin a ni.'
          },
          {
            question: 'Choka atangin eng rimtui nge lo nam?',
            options: ['Thingpui sen', 'Filter Coffee rimtui', 'Lassi thlum', 'Tui vawt'],
            explanation: 'Filter coffee rimtui tak no a an thlit chhuah chu a nam cham cham a ni.'
          },
          {
            question: 'Pu kha eng thuthlengah nge a thut?',
            options: ['Plastic thuthleng', 'Hmanlai hrui thuthleng awm nuam', 'Thing thuthleng', 'Thuthleng inthing'],
            explanation: 'Hmanlai hrui thuthleng awm nuam takah a thu a ni.'
          }
        ]
      }
    }
  },
  {
    id: 'story-2',
    title: 'The Village Train Journey and Mango Orchard',
    regionHint: 'Summer Vacation Tradition',
    narrative: `During the hot summer holidays, the entire joint family boarded the red passenger train to ancestral Ratnagiri. Through the open iron-barred window, cool breezes smelled of drying hay and damp red mud. At each small station, vendors shouted 'Garam Chai! Garam Mungfali!'. Upon arriving at the old tiled-roof ancestral home, grandmother had already laid out bamboo mats under the sprawling green Alphonso mango tree, where baskets of sweet, golden mangoes were soaking in cold well water.`,
    questions: [
      {
        question: 'What destination was the family traveling to for summer?',
        options: ['Shimla hills', 'Ancestral home in Ratnagiri', 'Kolkata riverbank', 'Varanasi ghats'],
        correctIndex: 1,
        explanation: 'The family was journeying to their ancestral house in Ratnagiri.'
      },
      {
        question: 'Where did grandmother lay out the bamboo mats?',
        options: ['Inside the kitchen', 'On the open rooftop terrace', 'Under the green Alphonso mango tree', 'Next to the cattle shed'],
        correctIndex: 2,
        explanation: 'Mats were laid under the shade of the grand Alphonso mango tree.'
      },
      {
        question: 'How were the sweet mangoes being cooled before eating?',
        options: ['In a steel refrigerator', 'Soaking in cold well water baskets', 'Buried in salt jars', 'Packed in dry ice'],
        correctIndex: 1,
        explanation: 'Baskets of fresh mangoes were soaked in cool bucket water drawn from the well.'
      }
    ],
    translations: {
      hi: {
        title: 'गाँव की रेल यात्रा और आम का बगीचा',
        regionHint: 'गर्मियों की छुट्टियों की पुरानी यादें',
        narrative: 'गर्मियों की छुट्टियों में पूरा संयुक्त परिवार लाल पैसेंजर ट्रेन से अपने पुराने गाँव रत्नागिरी जा रहा था। ट्रेन की खुली खिड़की से ठंडी हवा, सूखे चारे और गीली लाल मिट्टी की महक आ रही थी। हर छोटे स्टेशन पर फेरीवाले पुकारते: गरमा-गरम चाय! गरम मूँगफली! पुराने खपरैल वाले घर पहुँचने पर, दादी ने बड़े से अल्फांसो आम के पेड़ के नीचे बाँस की चटाइयाँ बिछा दी थीं, जहाँ कुएँ के ठंडे पानी में मीठे सुनहरे आम रखे हुए थे।',
        questions: [
          {
            question: 'परिवार गर्मियों की छुट्टियों में कहाँ जा रहा था?',
            options: ['शिमला', 'रत्नागिरी का पैतृक घर', 'कोलकाता', 'वाराणसी घाट'],
            explanation: 'परिवार अपने रत्नागिरी वाले पुराने घर जा रहा था।'
          },
          {
            question: 'दादी ने बाँस की चटाइयाँ कहाँ बिछाई थीं?',
            options: ['रसोई में', 'छत पर', 'अल्फांसो आम के पेड़ के नीचे', 'गोशाला के पास'],
            explanation: 'चटाइयाँ बड़े से आम के पेड़ की ठंडी छांव में बिछाई गई थीं।'
          },
          {
            question: 'मीठे आमों को खाने से पहले कैसे ठंडा किया जा रहा था?',
            options: ['फ्रिज में', 'कुएँ के ठंडे पानी की टोकरियों में', 'नमक के मर्तबान में', 'बर्फ में'],
            explanation: 'कुएँ से निकाले गए ताज़े ठंडे पानी में आम रखे गए थे।'
          }
        ]
      },
      as: {
        title: 'গাঁওৰ ৰেল যাত্ৰা আৰু আমৰ বাগিচা',
        regionHint: 'গৰমৰ বন্ধৰ সোণালী স্মৃতি',
        narrative: 'গৰমৰ বন্ধত সমগ্ৰ পৰিয়ালটোৱে ৰেলত উঠি নিজৰ পুৰণি গাঁওলৈ যাত্ৰা কৰিছিল। মুকলি খিৰিকীৰে অহা শীতল বতাহে কঢ়িয়াই আনিছিল মাটিৰ সুবাস। ষ্টেচনে ষ্টেচনে চাহ আৰু বাদাম বিক্ৰেতাৰ মাত। পুৰণি ঘৰ পোৱাৰ পিছত আইতাই ডাঙৰ আম গছজোপাৰ তলত শীতল পাটি পাৰি থৈছিল, য’ত কুঁৱাৰ ঠাণ্ডা পানীত থোৱা মিঠা পকা আম সজোৱা আছিল।',
        questions: [
          {
            question: 'পৰিয়ালটো বন্ধৰ সময়ত ক’লৈ গৈছিল?',
            options: ['শ্বিলং', 'গাঁওৰ পুৰণি ঘৰলৈ', 'কলকাতা', 'বাৰাণসী'],
            explanation: 'পৰিয়ালটো নিজৰ পুৰণি গাঁৱৰ ঘৰলৈ গৈছিল।'
          },
          {
            question: 'আইতাই পাটি ক’ত পাৰি থৈছিল?',
            options: ['ৰান্ধনীঘৰত', 'ছাদৰ ওপৰত', 'ডাঙৰ আম গছৰ ছাঁত', 'চোতালৰ মূৰত'],
            explanation: 'ডাঙৰ আমজোপাৰ শীতল ছাঁত পাটি পৰা হৈছিল।'
          },
          {
            question: 'আমবোৰ কেনেদৰে ঠাণ্ডা কৰা হৈছিল?',
            options: ['ফ্ৰিজত', 'কুঁৱাৰ ঠাণ্ডা পানীত', 'বালিত পুতি', 'বৰফত'],
            explanation: 'কুঁৱাৰ সতেজ ঠাণ্ডা পানীত আমবোৰ থোৱা হৈছিল।'
          }
        ]
      },
      lus: {
        title: 'Khaw Liana Train Zin leh Theihai Huan',
        regionHint: 'Nipui Chawlh Hriatrengna',
        narrative: 'Nipui chawlh laia train sen pui a chhungkaw zin thawnthu a ni. Tukverh atangin thli vawt tak leh ram rimtui a lo nam a. Khua an thlen chuan Pi chuan theihai kung pui hnuaiiah phairuam a lo phah a, theihai thlum tak tuikhur vawt a chiah chu an ei ho a ni.',
        questions: [
          {
            question: 'Chhungkua kha khawiah nge an zin?',
            options: ['Shimla', 'An hmanlai khua', 'Kolkata', 'Varanasi'],
            explanation: 'An hmanlai khua a pi leh pute in lamah an zin a ni.'
          },
          {
            question: 'Pi khan phairuam khawiah nge a phah?',
            options: ['Chokaah', 'In chungah', 'Theihai kung hlim hnuaiah', 'Kawtlaiah'],
            explanation: 'Theihai kung hlim hnuaiah phairuam a lo phah a ni.'
          },
          {
            question: 'Theihai kha engtin nge an tih vawh?',
            options: ['Fridge-ah', 'Tuikhur tui vawtah chiahin', 'Chi burah', 'Vur karah'],
            explanation: 'Tuikhur tui vawt takah an chiah a ni.'
          }
        ]
      }
    }
  },
  {
    id: 'story-3',
    title: 'Diwali Eve and the Brass Diyas',
    regionHint: 'Festival of Lights',
    narrative: `Two days before Diwali, the brass lamps were brought down from the wooden attic and polished with tamarind paste and wood ash until they gleamed like fresh gold. The courtyard was washed with water, and colourful dry rice flour was sprinkled to draw an intricate peacocks rangoli. As twilight deepened, little cotton wicks soaked in fragrant mustard and sesame oil were lit one by one, creating a soothing golden glow across the doorway.`,
    questions: [
      {
        question: 'What traditional ingredients were used to polish the brass lamps?',
        options: ['Soap detergent', 'Tamarind paste and wood ash', 'Lemon juice and salt', 'Coconut oil'],
        correctIndex: 1,
        explanation: 'Tamarind paste and wood ash gently polished the antique brass lamps.'
      },
      {
        question: 'What creature was drawn in the colorful rice flour rangoli?',
        options: ['An elephant', 'An intricate peacock', 'A lotus flower', 'A morning swan'],
        correctIndex: 1,
        explanation: 'A graceful peacock rangoli adorned the central entrance courtyard.'
      }
    ],
    translations: {
      hi: {
        title: 'दीवाली की शाम और पीतल के दीये',
        regionHint: 'रोशनी का पावन पर्व',
        narrative: 'दीवाली से दो दिन पहले, लकड़ी की अटारी से पीतल के पुराने दीये उतारे गए और उन्हें इमली और राख से तब तक चमकाया गया जब तक वे सोने जैसे न चमकने लगे। आँगन में पानी छिड़का गया और चावल के रंग-बिरंगे आटे से सुंदर मोर की रंगोली बनाई गई। शाम ढलते ही सरसों और तिल के तेल में भिगोई रुई की बत्तियाँ जलाई गईं, जिससे पूरा घर सुनहरी रोशनी से जगमगा उठा।',
        questions: [
          {
            question: 'पीतल के दीयों को चमकाने के लिए किस चीज़ का इस्तेमाल किया गया?',
            options: ['डिटर्जेंट', 'इमली का पेस्ट और राख', 'नींबू और नमक', 'नारियल तेल'],
            explanation: 'इमली और राख से पीतल के दीये चमकाए गए।'
          },
          {
            question: 'चावल के आटे से आँगन में किसकी सुंदर रंगोली बनाई गई थी?',
            options: ['हाथी', 'सुंदर मोर', 'कमल का फूल', 'हंस'],
            explanation: 'आँगन में सुंदर मोर की रंगोली बनाई गई थी।'
          }
        ]
      },
      as: {
        title: 'দীপাৱলীৰ সন্ধিয়া আৰু পিতলৰ চাকি',
        regionHint: 'পোহৰৰ উৎসৱ',
        narrative: 'দীপাৱলীৰ দুদিন আগতেই ওপৰৰ পৰা পুৰণি পিতলৰ চাকিকেন্তা নমালে আৰু তেঁতেলী আৰু ছাইৰে ঘঁহি সোণৰ দৰে উজলাই তুলিলে। চোতালত পানী ছটিয়াই চাউলৰ গুড়িৰে সুন্দৰ ময়ূৰৰ ৰঙালী অঁকা হ’ল। সন্ধিয়া সৰিয়হৰ তেলৰ শলিতাবোৰ এডাল এডালকৈ জ্বলাই দিয়া হ’ল আৰু গোটেই ঘৰখন সোণালী পোহৰেৰে উদ্ভাসিত হৈ পৰিল।',
        questions: [
          {
            question: 'পিতলৰ চাকিবোৰ কিহেৰে ঘঁহি উজ্জ্বল কৰা হৈছিল?',
            options: ['চাবোন', 'তেঁতেলী আৰু ছাই', 'নেমু আৰু নিমখ', 'নাৰিকল তেল'],
            explanation: 'তেঁতেলী আৰু ছাইৰে পিতলৰ চাকিবোৰ উজলাই তোলা হৈছিল।'
          },
          {
            question: 'চোতালত চাউলৰ গুড়িৰে কিহৰ ৰঙালী অঁকা হৈছিল?',
            options: ['হাতী', 'সুন্দৰ ময়ূৰ', 'পদ্ম ফুল', 'ৰাজহাঁহ'],
            explanation: 'চোতালত মনোমোহা ময়ূৰৰ ৰঙালী অঁকা হৈছিল।'
          }
        ]
      },
      lus: {
        title: 'Diwali Zan leh Dar Khawnvar Mawi',
        regionHint: 'Eng Kut Ropui',
        narrative: 'Diwali hma ni hnih ah dar khawnvarte chu chhuah zalin rangkachak ang maia tle turin an nawt fai a. Kawtlaiah mawi takin par an ziak a. Tlai lamah hriak khawnvar an chhi eng tlar dal a, in chhung zawng zawng chu rangkachak eng mawi takin a luah khat ta a ni.',
        questions: [
          {
            question: 'Dar khawnvar kha engin nge an nawh fiah?',
            options: ['Sahbawn', 'Thing vut leh theithur', 'Nimbu leh chi', 'Hriak'],
            explanation: 'Thing vut leh theithur hmangin an nawt fai a ni.'
          },
          {
            question: 'Kawtlaiah eng lem nge mawi takin an ziah?',
            options: ['Sai', 'Va-pual mawi tak', 'Senhri', 'Vakullu'],
            explanation: 'Va-pual mawi tak lem an ziak a ni.'
          }
        ]
      }
    }
  }
];

export interface VisualObjectItem {
  id: string;
  name: string;
  category: string;
  hint1: string;
  hint2: string;
  svgIcon: string;
  fact: string;
}

export const OBJECT_ITEMS: VisualObjectItem[] = [
  {
    id: 'obj-ne-tea-cup',
    name: 'Clay & Ceramic Tea Cup',
    category: 'Kitchenware & Morning Routine',
    hint1: 'Used every morning and afternoon for hot Assam chai',
    hint2: 'Has a small curved handle to hold warm liquid without burning hands',
    svgIcon: 'coffee',
    fact: 'Having warm tea with family has been a daily comforting ritual across generations.'
  },
  {
    id: 'obj-ne-umbrella',
    name: 'Traditional Rain Umbrella',
    category: 'Daily Care & Weather Protection',
    hint1: 'Carried during morning walks when monsoon clouds gather',
    hint2: 'Opens with ribs of fabric to shelter you from rain and bright sun',
    svgIcon: 'umbrella',
    fact: 'In the rainy hills of North East India, an umbrella is an indispensable everyday companion.'
  },
  {
    id: 'obj-ne-comb',
    name: 'Wooden Hair Comb',
    category: 'Personal Care & Morning Routine',
    hint1: 'Found on the dressing table next to the mirror',
    hint2: 'Has smooth wooden teeth used gently to neaten hair after a bath',
    svgIcon: 'comb',
    fact: 'Handmade neem and wooden combs have been used for centuries for gentle scalp care.'
  },
  {
    id: 'obj-1',
    name: 'Vintage Brass Filter Coffee Dabarah',
    category: 'Kitchenware & Morning Routine',
    hint1: 'Used for serving hot South Indian filter kaapi with froth',
    hint2: 'Made of heavy polished brass with a tumbler and a wide rimmed cup',
    svgIcon: 'coffee',
    fact: 'The wide rim cup helps cool the boiling coffee to a gentle sipping temperature.'
  },
  {
    id: 'obj-2',
    name: 'Antique Wooden Radio Set',
    category: 'Music & Evening Nostalgia',
    hint1: 'Has tuning dials and a warm speaker cloth grill',
    hint2: 'Famous for playing Ameen Sayani and AIR Vividh Bharati',
    svgIcon: 'radio',
    fact: 'Families gathered around this single set every evening for news and classical melodies.'
  },
  {
    id: 'obj-3',
    name: 'Brass Puja Bell (Ghanti)',
    category: 'Morning Prayer & Spiritual',
    hint1: 'Rung gently during morning and evening aarti',
    hint2: 'Has a melodious acoustic chime often carved with Garuda or Nandi on top',
    svgIcon: 'bell',
    fact: 'The acoustic vibration is believed to clear mental distraction and bring serene focus.'
  },
  {
    id: 'obj-4',
    name: 'Handwoven Khadi Kurta & Shawl',
    category: 'Comfort Wear & Heritage',
    hint1: 'Spun from pure breathable Indian cotton yarn',
    hint2: 'Keeps one cool in summer afternoons and comfortable in breezy mornings',
    svgIcon: 'shirt',
    fact: 'Khadi represents self-reliance, gentleness on sensitive skin, and timeless elegance.'
  },
  {
    id: 'obj-5',
    name: 'Classic Reading Spectacles with Case',
    category: 'Daily Care & Reading',
    hint1: 'Found resting on the morning newspaper or bedside table',
    hint2: 'Helps in reading the morning headlines and letters from grandchildren',
    svgIcon: 'glasses',
    fact: 'Keeping spectacles in a designated felt case prevents scratches and disorientation.'
  }
];
