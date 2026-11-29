import { describe, it, expect } from 'vitest';
import { buildTurnPrompt, checkTurn, VoiceTurnRequest, VoiceTurnRequestSchema } from './turn';
import { PHRASES } from './phrases';

const req = (over: Partial<VoiceTurnRequest> = {}): VoiceTurnRequest => ({
  consent: true, consent_version: 'v1', audio: 'A'.repeat(200), mime_type: 'audio/webm;codecs=opus', language: 'en', honorific: 'Aita',
  question: { text: 'Aita, tell me about Rina.', topic: { kind: 'family', label: 'Rina', detail: 'daughter' } }, previous: [],
  topics_to_avoid: ['hospital'], follow_ups_used: 0, max_follow_ups: 2, fallback_reply: 'Thank you for sharing about Rina, Aita.', ...over
});
const model = (over: Record<string, unknown> = {}) => ({
  transcript: 'She makes pitha for Bihu and we drink tea.', understood: true, mood: 'positive', wants_to_stop: false,
  reply: 'Pitha and tea with Rina sound so warm, Aita.', follow_up: 'Which pitha does she make for you?',
  mentions: [{ kind: 'food', name: 'pitha' }, { kind: 'event', name: 'Bihu' }], ...over
});
const check = (m: unknown, r: Partial<VoiceTurnRequest> = {}) => {
  const out = checkTurn(m, req(r), req(r).fallback_reply ?? '');
  if ('error' in out) throw new Error(out.error);
  return out;
};

describe('voice turn checks', () => {
  it('passes a warm reply and one gentle follow-up through', () => {
    const t = check(model());
    expect(t).toMatchObject({ replySource: 'model', reply: 'Pitha and tea with Rina sound so warm, Aita.', followUp: 'Which pitha does she make for you?', notes: [] });
    expect(t.mentions.map(m => m.name)).toEqual(['pitha', 'Bihu']);
  });

  it('replaces an unsafe reply with the approved reply, and drops an unsafe follow-up', () => {
    const t = check(model({ reply: 'You seem to have memory loss, Aita.', follow_up: 'Do you remember her wedding?' }));
    expect(t).toMatchObject({ reply: 'Thank you for sharing about Rina, Aita.', replySource: 'fixed', followUp: null });
    expect(t.notes.join(' ')).toMatch(/clinical wording/);
    expect(t.notes.join(' ')).toMatch(/memory test/);
  });

  it.each([
    ['topic to avoid', { follow_up: 'Was she with you at the hospital?' }],
    ['health', { follow_up: 'What medicine does Rina bring?' }],
    ['two questions', { follow_up: 'Who came? What did you eat?' }]
  ])('drops a follow-up with %s', (_n, over) => {
    expect(check(model(over)).followUp).toBeNull();
  });

  it('a reply that asks a question is not used (questions belong in the follow-up)', () => {
    expect(check(model({ reply: 'How lovely, what did she cook?' })).replySource).toBe('fixed');
  });

  it('no follow-up past the limit, when not understood, or when they are sad or want to stop', () => {
    expect(check(model(), { follow_ups_used: 2 }).followUp).toBeNull();
    expect(check(model(), { max_follow_ups: 1, follow_ups_used: 1 }).followUp).toBeNull();
    expect(check(model({ understood: false })).followUp).toBeNull();
    expect(check(model({ mood: 'sad' })).followUp).toBeNull();
    expect(check(model({ wants_to_stop: true })).followUp).toBeNull();
  });

  it('distress gets a fixed comforting line in the patient language and no follow-up', () => {
    const t = check(model({ mood: 'distressed', reply: 'Oh no.' }), { language: 'as' });
    expect(t).toMatchObject({ reply: PHRASES.as.comfort, replySource: 'fixed', followUp: null });
  });

  it('checks the script for Assamese replies and leaves out mentions touching avoided topics', () => {
    const t = check(model({ reply: 'This is English.', mentions: [{ kind: 'place', name: 'the hospital' }, { kind: 'person', name: 'ৰীনা' }] }), { language: 'as', fallback_reply: 'ধন্যবাদ।' });
    expect(t).toMatchObject({ reply: 'ধন্যবাদ।', replySource: 'fixed' });
    expect(t.mentions.map(m => m.name)).toEqual(['ৰীনা']);
  });

  it('reports unusable model output', () => {
    expect(checkTurn({ text: 'hello' }, req(), '')).toHaveProperty('error');
  });

  it('the prompt carries the question, earlier turns, the avoid list and the follow-up rule', () => {
    const p = buildTurnPrompt(req({ previous: [{ speaker: 'sneha', text: 'Tell me about Rina.' }, { speaker: 'patient', text: 'She is kind.' }], follow_ups_used: 2 }));
    expect(p).toContain('Aita, tell me about Rina.');
    expect(p).toContain('Patient: She is kind.');
    expect(p).toContain('Never bring up: hospital');
    expect(p).toContain('"follow_up": null.');
  });

  it('the request schema bounds the audio and its type', () => {
    expect(VoiceTurnRequestSchema.safeParse(req()).success).toBe(true);
    expect(VoiceTurnRequestSchema.safeParse(req({ mime_type: 'video/mp4' })).success).toBe(false);
    expect(VoiceTurnRequestSchema.safeParse(req({ audio: 'A'.repeat(2_000_001) })).success).toBe(false);
    expect(VoiceTurnRequestSchema.safeParse({ ...req(), consent: false }).success).toBe(false);
  });
});

describe('memory-test wording in Indian languages (from a real generated follow-up)', () => {
  it.each([
    ['as', 'আৰু কিবা বিশেষ কথা মনত পৰিছে নেকি?'],
    ['as', 'সেই দিনটোৰ কথা মনত আছেনে?'],
    ['hi', 'क्या आपको वो दिन याद आता है?'],
    ['lus', 'Chu ni chu i hre reng em?']
  ] as const)('drops %s follow-up: %s', (language, followUp) => {
    const out = checkTurn(model({ follow_up: followUp, reply: language === 'as' ? 'বৰ ভাল লাগিল।' : language === 'hi' ? 'बहुत अच्छा लगा।' : 'A nuam hle.' }), req({ language }), '');
    if ('error' in out) throw new Error(out.error);
    expect(out.followUp).toBeNull();
    expect(out.notes.join(' ')).toMatch(/memory test/);
  });
});
