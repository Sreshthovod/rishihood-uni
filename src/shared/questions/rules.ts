import { questionProblems } from './validate.js';
import { PersonalQuestion, QuestionContext, QuestionLanguage, Topic, TopicKind } from './types.js';

/**
 * Rule-based personal questions: fixed, warm templates filled with what the caregiver entered.
 * No model and no network. They only restate the caregiver's own entries, so they need no approval.
 * Assamese and Mizo wording needs native-speaker review (docs/LANGUAGE_SUPPORT.md).
 */

export const RULES_VERSION = 'rules-v2';

interface Template { text: string; hint: string; reply: string; chips: [string, string, string] }
type Templates = Record<QuestionLanguage, Template>;

const GENTLE: Record<TopicKind, boolean> = {
  family: false, memory: false, work: false, festival: true, food: true, music: true, hobby: true, place: true, routine: true, object: true, story: true
};

// {h} = how the person is addressed, {x} = the topic as the caregiver wrote it.
const T: Record<TopicKind, Templates> = {
  family: {
    en: { text: '{h}, tell me a little about {x}. What do you enjoy doing together?', hint: 'You could talk about a happy day with {x}.', reply: 'Thank you for sharing about {x}, {h}. That sounds lovely.', chips: ['We like talking', '{x} visits me', 'We eat together'] },
    hi: { text: '{h}, {x} के बारे में थोड़ा बताइए। आप दोनों साथ में क्या करना पसंद करते हैं?', hint: '{x} के साथ बिताया कोई खुशी का दिन बता सकते हैं।', reply: '{x} के बारे में बताने के लिए धन्यवाद, {h}। बहुत अच्छा लगा।', chips: ['हम बातें करते हैं', '{x} मिलने आते हैं', 'साथ खाना खाते हैं'] },
    as: { text: '{h}, {x}ৰ বিষয়ে অলপ কওকচোন। আপোনালোকে একেলগে কি কৰি ভাল পায়?', hint: '{x}ৰ সৈতে কটোৱা কোনো আনন্দৰ দিনৰ কথা ক’ব পাৰে।', reply: '{x}ৰ কথা কোৱাৰ বাবে ধন্যবাদ, {h}। শুনি বৰ ভাল লাগিল।', chips: ['আমি কথা পাতোঁ', '{x} মোক চাবলৈ আহে', 'একেলগে খাওঁ'] },
    lus: { text: '{h}, {x} chungchang han sawi teh. Eng nge in ho tlang a tih in duh?', hint: '{x} nen ni hlimawm tak in hman chu i sawi thei.', reply: '{x} chungchang i sawi avangin ka lawm e, {h}.', chips: ['Kan inbe thin', '{x} min tlawh thin', 'Kan ei ho thin'] }
  },
  festival: {
    en: { text: '{h}, what do you like most about {x}?', hint: 'You could talk about the food, the music or the people.', reply: '{x} sounds so joyful, {h}. Thank you for telling me.', chips: ['The food', 'The music and dancing', 'Being with family'] },
    hi: { text: '{h}, {x} में आपको सबसे अच्छा क्या लगता है?', hint: 'खाने, संगीत या लोगों के बारे में बता सकते हैं।', reply: '{x} बहुत खुशी भरा लगता है, {h}। बताने के लिए धन्यवाद।', chips: ['खाना', 'संगीत और नाच', 'परिवार के साथ रहना'] },
    as: { text: '{h}, {x}ত আপুনি কি আটাইতকৈ ভাল পায়?', hint: 'খাদ্য, গীত-নাচ বা মানুহৰ কথা ক’ব পাৰে।', reply: '{x}ৰ কথা শুনি বৰ আনন্দ লাগিল, {h}।', chips: ['খাদ্য', 'গীত আৰু নাচ', 'পৰিয়ালৰ সৈতে থকা'] },
    lus: { text: '{h}, {x}-ah eng nge i duh ber?', hint: 'Chaw te, hla leh lam te, mi te chungchang i sawi thei.', reply: '{x} chu a hlimawm hle mai, {h}.', chips: ['Chaw', 'Hla leh lam', 'Chhungte nena awm'] }
  },
  food: {
    en: { text: '{h}, how do you like your {x} made?', hint: 'You could tell me who used to cook it, or when you eat it.', reply: 'That sounds delicious, {h}!', chips: ['Hot and fresh', 'Made at home', 'With rice'] },
    hi: { text: '{h}, आपको {x} कैसे बना हुआ पसंद है?', hint: 'बता सकते हैं कि इसे कौन बनाता था या कब खाते हैं।', reply: 'सुनकर ही स्वाद आ गया, {h}!', chips: ['गरम-गरम', 'घर का बना', 'चावल के साथ'] },
    as: { text: '{h}, আপুনি {x} কেনেকৈ বনোৱা ভাল পায়?', hint: 'কোনে ৰান্ধিছিল বা কেতিয়া খায় সেই কথা ক’ব পাৰে।', reply: 'শুনিয়েই সোৱাদ লাগিল, {h}!', chips: ['গৰম গৰম', 'ঘৰত বনোৱা', 'ভাতৰ সৈতে'] },
    lus: { text: '{h}, {x} chu engtin nge siam i duh?', hint: 'Tuin nge a siam thin, engtikah nge i ei thin tih i sawi thei.', reply: 'A tui hle ang e, {h}!', chips: ['A lum laiin', 'In lama siam', 'Buh nen'] }
  },
  music: {
    en: { text: '{h}, what do you enjoy most about {x}?', hint: 'You could name a song you like, or say when you listen to it.', reply: 'Music brings such warmth, {h}. Thank you.', chips: ['The tune', 'The words', 'It feels peaceful'] },
    hi: { text: '{h}, {x} में आपको सबसे अच्छा क्या लगता है?', hint: 'कोई पसंदीदा गाना या कब सुनते हैं, बता सकते हैं।', reply: 'संगीत मन को सुकून देता है, {h}। धन्यवाद।', chips: ['धुन', 'बोल', 'मन शांत होता है'] },
    as: { text: '{h}, {x}ৰ কি কথা আপুনি আটাইতকৈ ভাল পায়?', hint: 'প্ৰিয় গীত এটা বা কেতিয়া শুনে সেই কথা ক’ব পাৰে।', reply: 'গীতে মন শান্ত কৰে, {h}। ধন্যবাদ।', chips: ['সুৰটো', 'কথাখিনি', 'মন শান্ত হয়'] },
    lus: { text: '{h}, {x}-ah eng nge i duh ber?', hint: 'Hla i duh zawng emaw, engtikah nge i ngaihthlak thin tih i sawi thei.', reply: 'Hla hian rilru a tihnuam thin, {h}.', chips: ['A ri', 'A thu', 'Rilru a nuam'] }
  },
  hobby: {
    en: { text: '{h}, what do you enjoy about {x}?', hint: 'You could tell me how you started, or who you do it with.', reply: 'How lovely, {h}. Thank you for sharing.', chips: ['It relaxes me', 'I do it with family', 'I like it a lot'] },
    hi: { text: '{h}, {x} में आपको क्या अच्छा लगता है?', hint: 'कैसे शुरू किया या किसके साथ करते हैं, बता सकते हैं।', reply: 'बहुत अच्छा, {h}। बताने के लिए धन्यवाद।', chips: ['मन को आराम मिलता है', 'परिवार के साथ करते हैं', 'बहुत पसंद है'] },
    as: { text: '{h}, {x}ত আপুনি কি ভাল পায়?', hint: 'কেনেকৈ আৰম্ভ কৰিছিল বা কাৰ সৈতে কৰে ক’ব পাৰে।', reply: 'বৰ ভাল কথা, {h}। ধন্যবাদ।', chips: ['মনটো শান্ত লাগে', 'পৰিয়ালৰ সৈতে কৰোঁ', 'বৰ ভাল পাওঁ'] },
    lus: { text: '{h}, {x}-ah eng nge i duh?', hint: 'Engtin nge i tan, tu nen nge i tih thin tih i sawi thei.', reply: 'A ropui e, {h}. Ka lawm e.', chips: ['Ka rilru a nuam', 'Chhungte nen', 'Ka duh hle'] }
  },
  place: {
    en: { text: '{h}, what is it like in {x}?', hint: 'You could talk about the river, the fields, the market or the people.', reply: '{x} sounds beautiful, {h}.', chips: ['Very green', 'Peaceful', 'Friendly people'] },
    hi: { text: '{h}, {x} कैसी जगह है?', hint: 'नदी, खेत, बाज़ार या लोगों के बारे में बता सकते हैं।', reply: '{x} बहुत सुंदर लगता है, {h}।', chips: ['बहुत हरा-भरा', 'शांत', 'अच्छे लोग'] },
    as: { text: '{h}, {x} ঠাইখন কেনেকুৱা?', hint: 'নদী, পথাৰ, বজাৰ বা মানুহৰ কথা ক’ব পাৰে।', reply: '{x} বৰ ধুনীয়া ঠাই যেন লাগিছে, {h}।', chips: ['সেউজীয়া', 'শান্ত', 'মানুহবোৰ ভাল'] },
    lus: { text: '{h}, {x} chu engtiang hmun nge?', hint: 'Lui te, lo te, bazar te, mi te chungchang i sawi thei.', reply: '{x} chu a mawi hle ang, {h}.', chips: ['A hring dup', 'A muang', 'Mi an tha'] }
  },
  work: {
    en: { text: '{h}, what did you enjoy about your work as {x}?', hint: 'You could talk about the people you worked with, or a good day at work.', reply: 'Thank you for telling me about your work, {h}.', chips: ['The people', 'Helping others', 'Learning new things'] },
    hi: { text: '{h}, {x} के रूप में अपने काम में आपको क्या अच्छा लगता था?', hint: 'साथ काम करने वालों या किसी अच्छे दिन के बारे में बता सकते हैं।', reply: 'अपने काम के बारे में बताने के लिए धन्यवाद, {h}।', chips: ['साथी लोग', 'दूसरों की मदद', 'नई बातें सीखना'] },
    as: { text: '{h}, {x} হিচাপে কাম কৰোঁতে আপুনি কি ভাল পাইছিল?', hint: 'সহকৰ্মী বা কামৰ কোনো ভাল দিনৰ কথা ক’ব পাৰে।', reply: 'আপোনাৰ কামৰ কথা কোৱাৰ বাবে ধন্যবাদ, {h}।', chips: ['সহকৰ্মীসকল', 'আনক সহায় কৰা', 'নতুন কথা শিকা'] },
    lus: { text: '{h}, {x} hna i thawh laiin eng nge i duh ber?', hint: 'I thawhpuite emaw, ni tha tak emaw i sawi thei.', reply: 'I hna chungchang i sawi avangin ka lawm e, {h}.', chips: ['Thawhpuite', 'Mi tanpui', 'Thil thar zir'] }
  },
  memory: {
    en: { text: '{h}, I would love to hear about {x}. What was it like?', hint: 'You could tell me who was there, or how it felt.', reply: 'Thank you for sharing that with me, {h}.', chips: ['It was happy', 'Family was there', 'I liked it'] },
    hi: { text: '{h}, {x} के बारे में सुनना अच्छा लगेगा। कैसा था?', hint: 'कौन साथ था या कैसा लगा, बता सकते हैं।', reply: 'यह बताने के लिए धन्यवाद, {h}।', chips: ['बहुत अच्छा था', 'परिवार साथ था', 'मुझे पसंद आया'] },
    as: { text: '{h}, {x}ৰ কথা শুনিবলৈ মন গৈছে। কেনেকুৱা আছিল?', hint: 'কোন আছিল বা কেনে লাগিছিল ক’ব পাৰে।', reply: 'এই কথা কোৱাৰ বাবে ধন্যবাদ, {h}।', chips: ['বৰ আনন্দৰ আছিল', 'পৰিয়াল আছিল', 'ভাল লাগিছিল'] },
    lus: { text: '{h}, {x} chungchang ka hriat duh e. Engtiang nge a nih?', hint: 'Tu nge an awm, engtin nge i hriat tih i sawi thei.', reply: 'Min hrilh avangin ka lawm e, {h}.', chips: ['A hlimawm', 'Chhungte an awm', 'Ka duh'] }
  },
  routine: {
    en: { text: '{h}, tell me about your {x}. What do you like about it?', hint: 'You could say where you do it, or who is with you.', reply: 'That sounds like a nice part of your day, {h}.', chips: ['It is peaceful', 'I do it every day', 'Family joins me'] },
    hi: { text: '{h}, अपने "{x}" के बारे में बताइए। इसमें क्या अच्छा लगता है?', hint: 'कहाँ करते हैं या कौन साथ होता है, बता सकते हैं।', reply: 'यह आपके दिन का सुंदर हिस्सा लगता है, {h}।', chips: ['शांति मिलती है', 'रोज़ करता/करती हूँ', 'परिवार साथ होता है'] },
    as: { text: '{h}, আপোনাৰ "{x}"ৰ কথা কওকচোন। ইয়াত কি ভাল লাগে?', hint: 'ক’ত কৰে বা কোন সৈতে থাকে ক’ব পাৰে।', reply: 'এইটো আপোনাৰ দিনটোৰ এটা সুন্দৰ অংশ, {h}।', chips: ['মন শান্ত হয়', 'প্ৰতিদিনে কৰোঁ', 'পৰিয়াল থাকে'] },
    lus: { text: '{h}, i "{x}" chungchang han sawi teh. Eng nge i duh?', hint: 'Khawiah nge i tih thin, tu nen nge tih i sawi thei.', reply: 'I nitin nun a hmanraw tha tak a ni, {h}.', chips: ['A muang', 'Nitin ka ti', 'Chhungte an awm'] }
  },
  // Built-in activity items the patient is practising (Object Recognition, Story Recall): a relaxed chat about the theme.
  object: {
    en: { text: '{h}, tell me about the {x} at your home. How do you use it?', hint: 'You could say where it is kept, or who uses it with you.', reply: 'Thank you, {h}. Everyday things carry so many stories.', chips: ['Every morning', 'In the kitchen', 'With my family'] },
    hi: { text: '{h}, अपने घर के "{x}" के बारे में बताइए। आप इसे कैसे इस्तेमाल करते हैं?', hint: 'बता सकते हैं कि यह कहाँ रखा रहता है या कौन साथ में इस्तेमाल करता है।', reply: 'धन्यवाद, {h}। रोज़ की चीज़ों में कितनी बातें छिपी होती हैं।', chips: ['हर सुबह', 'रसोई में', 'परिवार के साथ'] },
    as: { text: '{h}, আপোনাৰ ঘৰৰ "{x}"ৰ কথা কওকচোন। আপুনি ইয়াক কেনেকৈ ব্যৱহাৰ কৰে?', hint: 'ক’ত ৰখা থাকে বা কোনে একেলগে ব্যৱহাৰ কৰে ক’ব পাৰে।', reply: 'ধন্যবাদ, {h}। দৈনন্দিন বস্তুবোৰৰো কিমান কথা থাকে।', chips: ['প্ৰতিদিনে ৰাতিপুৱা', 'পাকঘৰত', 'পৰিয়ালৰ সৈতে'] },
    lus: { text: '{h}, i in a "{x}" chungchang han sawi teh. Engtin nge i hman thin?', hint: 'Khawiah nge a awm thin, tu nen nge in hman tih i sawi thei.', reply: 'Ka lawm e, {h}. Nitin thil te pawh hian thu tam tak an nei.', chips: ['Zing tin', 'Chawhmeh siamna hmunah', 'Chhungte nen'] }
  },
  story: {
    en: { text: '{h}, what do you like about the story "{x}"?', hint: 'You could talk about a person in it, or a story like it from home.', reply: 'What a lovely way to see it, {h}.', chips: ['The people in it', 'It feels like home', 'The ending'] },
    hi: { text: '{h}, "{x}" कहानी में आपको क्या अच्छा लगता है?', hint: 'उसके किसी पात्र या घर की ऐसी ही किसी कहानी के बारे में बता सकते हैं।', reply: 'बहुत सुंदर बात कही, {h}।', chips: ['उसके लोग', 'घर जैसी लगती है', 'उसका अंत'] },
    as: { text: '{h}, "{x}" সাধুটোৰ কি কথা আপুনি ভাল পায়?', hint: 'সাধুটোৰ কোনো চৰিত্ৰ বা ঘৰৰ তেনেকুৱা সাধুৰ কথা ক’ব পাৰে।', reply: 'বৰ সুন্দৰ কথা ক’লে, {h}।', chips: ['সাধুটোৰ মানুহবোৰ', 'ঘৰৰ দৰে লাগে', 'শেষটো'] },
    lus: { text: '{h}, "{x}" thawnthu-ah hian eng nge i duh?', hint: 'A chhunga mi pakhat emaw, in lama thawnthu ang chi emaw i sawi thei.', reply: 'I sawi dan a mawi hle, {h}.', chips: ['A chhunga mite', 'In ang a ni', 'A tawp lam'] }
  }
};

/** Picture-step questions without a model: about the moment the caregiver described, never a test. */
const PHOTO: Record<'person' | 'moment', Templates> = {
  person: {
    en: { text: '{h}, here is a picture of {x}. What do you two like to do together?', hint: 'You could talk about a happy day with {x}.', reply: 'Thank you for telling me about {x}, {h}.', chips: ['We talk', 'We eat together', 'We go out'] },
    hi: { text: '{h}, यह {x} की तस्वीर है। आप दोनों साथ में क्या करना पसंद करते हैं?', hint: '{x} के साथ कोई खुशी का दिन बता सकते हैं।', reply: '{x} के बारे में बताने के लिए धन्यवाद, {h}।', chips: ['बातें करते हैं', 'साथ खाते हैं', 'घूमने जाते हैं'] },
    as: { text: '{h}, এইখন {x}ৰ ছবি। আপোনালোকে একেলগে কি কৰি ভাল পায়?', hint: '{x}ৰ সৈতে কটোৱা কোনো আনন্দৰ দিনৰ কথা ক’ব পাৰে।', reply: '{x}ৰ কথা কোৱাৰ বাবে ধন্যবাদ, {h}।', chips: ['কথা পাতোঁ', 'একেলগে খাওঁ', 'ফুৰিবলৈ যাওঁ'] },
    lus: { text: '{h}, hei hi {x} thlalak a ni. Eng nge in ho tlang a tih in duh?', hint: '{x} nen ni hlimawm tak in hman chu i sawi thei.', reply: '{x} chungchang i sawi avangin ka lawm e, {h}.', chips: ['Kan inbe', 'Kan ei ho', 'Kan chhuak ho'] }
  },
  moment: {
    en: { text: '{h}, this picture is from {x}. What was happening that day?', hint: 'You could tell me who was there, or what you did.', reply: 'Thank you for sharing that moment, {h}.', chips: ['We were together', 'It was a happy day', 'We had tea'] },
    hi: { text: '{h}, यह तस्वीर "{x}" की है। उस दिन क्या हो रहा था?', hint: 'कौन साथ था या आपने क्या किया, बता सकते हैं।', reply: 'वह पल बताने के लिए धन्यवाद, {h}।', chips: ['हम साथ थे', 'खुशी का दिन था', 'हमने चाय पी'] },
    as: { text: '{h}, এই ছবিখন "{x}"ৰ। সেইদিনা কি হৈছিল?', hint: 'কোন আছিল বা আপুনি কি কৰিছিল ক’ব পাৰে।', reply: 'সেই মুহূৰ্তটোৰ কথা কোৱাৰ বাবে ধন্যবাদ, {h}।', chips: ['আমি একেলগে আছিলোঁ', 'আনন্দৰ দিন আছিল', 'আমি চাহ খাইছিলোঁ'] },
    lus: { text: '{h}, he thlalak hi "{x}" a ni. Chumi ni chuan eng nge thleng?', hint: 'Tu nge an awm, eng nge in tih tih i sawi thei.', reply: 'Chumi hun chungchang i sawi avangin ka lawm e, {h}.', chips: ['Kan awm ho', 'Ni hlimawm a ni', 'Thingpui kan in'] }
  }
};

const fill = (s: string, h: string, x: string) => s.split('{h}').join(h).split('{x}').join(x);

export function ruleQuestionFor(topic: Topic, ctx: QuestionContext, patientId: string, createdAt: string): PersonalQuestion {
  const t = T[topic.kind][ctx.language];
  return {
    id: `rule:${topic.ref}:${ctx.language}`, patient_id: patientId, source: 'rule', status: 'approved', language: ctx.language,
    text: fill(t.text, ctx.honorific, topic.label), hint: fill(t.hint, ctx.honorific, topic.label),
    reply: fill(t.reply, ctx.honorific, topic.label), chips: t.chips.map(c => fill(c, ctx.honorific, topic.label)),
    topic: { kind: topic.kind, ref: topic.ref }, gentle: GENTLE[topic.kind], model_id: null, prompt_version: RULES_VERSION,
    created_at: createdAt, reviewed_by: null, reviewed_at: null, notes: []
  };
}

/** One rule-based question per topic, minus any that fail the same checks AI questions must pass. */
export function ruleQuestions(ctx: QuestionContext, patientId: string, createdAt: string): PersonalQuestion[] {
  return ctx.topics
    .map(topic => ruleQuestionFor(topic, ctx, patientId, createdAt))
    .filter(q => questionProblems({ topic_ref: q.topic.ref, text: q.text, hint: q.hint, reply: q.reply, chips: q.chips, gentle: q.gentle }, { ...ctx, easierDay: false }).length === 0);
}

/** A picture-step question for one photo's topic, from the templates above (used when no checked AI question exists). */
export function rulePhotoQuestion(topic: Topic, ctx: QuestionContext, patientId: string, createdAt: string): PersonalQuestion | null {
  const t = PHOTO[topic.kind === 'family' ? 'person' : 'moment'][ctx.language];
  const q: PersonalQuestion = {
    id: `rule-photo:${topic.ref}:${ctx.language}`, patient_id: patientId, source: 'rule', status: 'approved', language: ctx.language,
    text: fill(t.text, ctx.honorific, topic.label), hint: fill(t.hint, ctx.honorific, topic.label),
    reply: fill(t.reply, ctx.honorific, topic.label), chips: t.chips.map(c => fill(c, ctx.honorific, topic.label)),
    topic: { kind: topic.kind, ref: topic.ref }, gentle: true, model_id: null, prompt_version: RULES_VERSION,
    created_at: createdAt, reviewed_by: null, reviewed_at: null, notes: [], use: 'photo'
  };
  const problems = questionProblems({ topic_ref: q.topic.ref, text: q.text, hint: q.hint, reply: q.reply, chips: q.chips, gentle: true }, { ...ctx, easierDay: false });
  return problems.length ? null : q;
}
