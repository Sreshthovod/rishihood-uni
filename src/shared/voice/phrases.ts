import { QuestionLanguage } from '../questions/types.js';

/**
 * Fixed things SNEHA says in the conversation (no model involved). Assamese and Mizo wording needs
 * native-speaker review (docs/LANGUAGE_SUPPORT.md).
 */
export interface Phrases {
  /** Said immediately when the patient stops talking, while SNEHA thinks. */
  thinking: string[];
  sayAgain: string;
  noAnswer: string;
  comfort: string;
  moveOn: string;
  /** On-screen status while SNEHA listens / thinks. */
  listening: string;
  thinkingStatus: string;
}

export const PHRASES: Record<QuestionLanguage, Phrases> = {
  en: {
    thinking: ['Mm, I see.', 'That sounds lovely.', 'Thank you for telling me.'],
    sayAgain: 'I did not quite catch that. Could you say it once more?',
    noAnswer: 'Take your time. You can also tap an answer on the screen.',
    comfort: 'Thank you for sharing that with me. We can talk about something gentle now.',
    moveOn: 'That was lovely talking with you. Let us go on.',
    listening: 'Listening… take your time.',
    thinkingStatus: 'SNEHA is thinking…'
  },
  hi: {
    thinking: ['अच्छा, समझ गई।', 'यह सुनकर अच्छा लगा।', 'बताने के लिए धन्यवाद।'],
    sayAgain: 'मैं ठीक से सुन नहीं पाई। क्या आप एक बार फिर कह सकते हैं?',
    noAnswer: 'आराम से बताइए। आप स्क्रीन पर कोई उत्तर भी चुन सकते हैं।',
    comfort: 'मुझसे यह बाँटने के लिए धन्यवाद। अब हम किसी हल्की-फुल्की बात पर बात करते हैं।',
    moveOn: 'आपसे बात करके बहुत अच्छा लगा। चलिए आगे बढ़ते हैं।',
    listening: 'सुन रही हूँ… आराम से बोलिए।',
    thinkingStatus: 'SNEHA सोच रही है…'
  },
  as: {
    thinking: ['অ’, বুজি পালোঁ।', 'শুনি বৰ ভাল লাগিল।', 'কোৱাৰ বাবে ধন্যবাদ।'],
    sayAgain: 'মই ভালদৰে শুনিব নোৱাৰিলোঁ। আৰু এবাৰ ক’ব পাৰিবনে?',
    noAnswer: 'লাহে লাহে কওক। স্ক্ৰীণত এটা উত্তৰো বাছি ল’ব পাৰে।',
    comfort: 'মোক এই কথা কোৱাৰ বাবে ধন্যবাদ। এতিয়া আমি কিবা এটা ভাল কথা পাতোঁ।',
    moveOn: 'আপোনাৰ লগত কথা পাতি বৰ ভাল লাগিল। আহক, আগবাঢ়োঁ।',
    listening: 'শুনি আছোঁ… লাহে লাহে কওক।',
    thinkingStatus: 'SNEHA-এ ভাবি আছে…'
  },
  lus: {
    thinking: ['Aw, ka hria.', 'A ngaihnawm hle mai.', 'Min hrilh avangin ka lawm e.'],
    sayAgain: 'Ka hre fiah lo. Vawi khat i sawi nawn thei em?',
    noAnswer: 'Hun i hmang thei e. Screen-ah chhanna i thlang thei bawk.',
    comfort: 'Min hrilh avangin ka lawm e. Tunah thil nuam tak kan sawi ang.',
    moveOn: 'I hnena kan inbiak hi a nuam hle. I kal zel ang u.',
    listening: 'Ka ngaithla mek… hun i hmang thei.',
    thinkingStatus: 'SNEHA a ngaihtuah mek…'
  }
};
