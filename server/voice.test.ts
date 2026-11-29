import { describe, it, expect, beforeEach } from 'vitest';
import { handleVoice, handleVoiceSpeak, handleVoiceTurn, VOICE_TURNS_PER_DAY } from './voice.js';
import { createGeminiVoice } from './llm/gemini.js';
import { ApiRequest } from './http.js';
import { fakeAuth, MemoryStore } from './testing/memoryStore.js';
import { Deps } from './ports.js';
import { VoiceModel } from '../src/shared/voice/turn.js';

let store: MemoryStore;
let deps: Deps;
let lastSystem = '';
const body = (over: Record<string, unknown> = {}) => ({
  consent: true, consent_version: 'v1', audio: 'A'.repeat(400), mime_type: 'audio/webm;codecs=opus', language: 'en', honorific: 'Aita',
  question: { text: 'Aita, tell me about Rina.', topic: { kind: 'family', label: 'Rina', detail: 'daughter' } }, previous: [],
  topics_to_avoid: [], follow_ups_used: 0, max_follow_ups: 2, fallback_reply: 'Thank you, Aita.', ...over
});
const voice = (understand: () => Promise<unknown>): VoiceModel => ({
  listenModelIds: ['m1'], ttsModelId: 'tts1',
  understand: async req => { lastSystem = req.system; return { output: await understand(), modelId: 'm1' }; },
  speak: async () => ({ audioBase64: 'UklGRg==', mimeType: 'audio/wav' })
});
const good = { transcript: 'She makes pitha.', understood: true, mood: 'positive', wants_to_stop: false, reply: 'That sounds warm, Aita.', follow_up: 'Which pitha is your favourite?', mentions: [{ kind: 'food', name: 'pitha' }] };
const call = (h: typeof handleVoiceTurn, user: string | null, b: unknown) =>
  h({ method: 'POST', headers: user ? { authorization: `Bearer token-${user}` } : {}, query: {}, body: b } as ApiRequest, deps);

beforeEach(() => {
  store = new MemoryStore();
  lastSystem = '';
  deps = { auth: fakeAuth, store, voice: voice(async () => good) };
});

describe('POST /api/voice/turn', () => {
  it('needs sign-in, consent and a bounded request', async () => {
    expect((await call(handleVoiceTurn, null, body())).status).toBe(401);
    expect((await call(handleVoiceTurn, 'cg', body({ consent: false }))).status).toBe(400);
    expect((await call(handleVoiceTurn, 'cg', body({ audio: 'not base64!!'.repeat(20) }))).status).toBe(400);
    expect(lastSystem).toBe('');
  });

  it('returns a checked turn and stores no audio or words', async () => {
    const res = await call(handleVoiceTurn, 'cg', body());
    expect(res.status).toBe(200);
    expect((res.body as { turn: { reply: string; followUp: string } }).turn).toMatchObject({ reply: 'That sounds warm, Aita.', followUp: 'Which pitha is your favourite?' });
    expect(lastSystem).toContain('Aita, tell me about Rina.');
    expect(store.auditLog[0]).toMatchObject({ action: 'voice_turn', patient_id: null, meta: { model: 'm1', ok: true, understood: true, follow_up: true } });
    const logged = JSON.stringify(store.auditLog);
    expect(logged).not.toContain('pitha');
    expect(logged).not.toContain('AAAA');
  });

  it(`limits each caregiver to ${VOICE_TURNS_PER_DAY} turns a day`, async () => {
    for (let i = 0; i < VOICE_TURNS_PER_DAY; i++) store.auditLog.push({ actor_id: 'cg', patient_id: null, action: 'voice_turn', entity: 'voice', entity_id: null, meta: {}, at: new Date().toISOString() });
    expect(await call(handleVoiceTurn, 'cg', body())).toMatchObject({ status: 429, body: { error: { code: 'daily_limit' } } });
  });

  it('503 without voice, 502 when the model fails, is too slow, or answers nonsense', async () => {
    deps.voice = null;
    expect((await call(handleVoiceTurn, 'cg', body())).status).toBe(503);
    deps.voice = voice(async () => { throw new Error('model did not answer within 12 s'); });
    expect(await call(handleVoiceTurn, 'cg', body())).toMatchObject({ status: 502, body: { error: { code: 'voice_failed' } } });
    deps.voice = voice(async () => ({ nonsense: true }));
    expect(await call(handleVoiceTurn, 'cg', body())).toMatchObject({ status: 502, body: { error: { code: 'voice_unusable' } } });
  });
});

describe('POST /api/voice/speak', () => {
  it('speaks for a signed-in caregiver and records only counts', async () => {
    expect((await call(handleVoiceSpeak, null, { text: 'Hello', language: 'en' })).status).toBe(401);
    const res = await call(handleVoiceSpeak, 'cg', { text: 'নমস্কাৰ আইতা', language: 'as' });
    expect(res).toMatchObject({ status: 200, body: { audio: 'UklGRg==', mime_type: 'audio/wav', model_id: 'tts1' } });
    expect(store.auditLog[0]).toMatchObject({ action: 'voice_speak', meta: { chars: 12 } });
    expect((await call(handleVoiceSpeak, 'cg', { text: 'x'.repeat(401), language: 'en' })).status).toBe(400);
  });
});

describe('Gemini voice client', () => {
  type F = NonNullable<Parameters<typeof createGeminiVoice>[0]['fetch']>;
  const json = (status: number, b: unknown) => ({ ok: status < 400, status, json: async () => b });
  const answer = (text: string) => json(200, { candidates: [{ content: { parts: [{ text }] } }] });

  it('sends the audio inline and moves to the next model when the first is busy', async () => {
    const seen: string[] = [];
    const v = createGeminiVoice({ apiKey: 'k', listenModels: ['slow-model', 'fast-model'], retryDelayMs: 1, fetch: (async (url: string, init: { body: string }) => {
      seen.push(url.split('/models/')[1].split(':')[0]);
      expect(JSON.parse(init.body).contents[0].parts[0].inlineData).toMatchObject({ mimeType: 'audio/webm', data: 'QUJD' });
      return url.includes('slow-model') ? json(503, {}) : answer('{"ok":true}');
    }) as unknown as F });
    const res = await v.understand({ system: 's', audioBase64: 'QUJD', mimeType: 'audio/webm', timeoutMs: 10_000 });
    expect(res).toEqual({ output: { ok: true }, modelId: 'fast-model' });
    expect(seen).toEqual(['slow-model', 'slow-model', 'fast-model']); // one retry, then the fallback
  });

  it('does not try another model for a real error, and returns spoken audio', async () => {
    const v = createGeminiVoice({ apiKey: 'k', listenModels: ['a', 'b'], fetch: (async (url: string) =>
      url.includes('tts') ? json(200, { candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/wav', data: 'UklG' } }] } }] }) : json(400, {})) as unknown as F,
      ttsModel: 'some-tts' });
    await expect(v.understand({ system: 's', audioBase64: 'QUJD', mimeType: 'audio/webm', timeoutMs: 5000 })).rejects.toThrow('HTTP 400');
    expect(await v.speak({ text: 'Hello', timeoutMs: 5000 })).toEqual({ audioBase64: 'UklG', mimeType: 'audio/wav' });
    expect(() => createGeminiVoice({ apiKey: 'k', ttsModel: '../x' })).toThrow();
  });
});

describe('POST /api/voice/:action (one function file)', () => {
  it('sends turn and speak to their handlers, and anything else to 404', async () => {
    const req = (action: string) => ({ method: 'POST', headers: {}, query: { action }, body: {} } as ApiRequest);
    expect((await handleVoice(req('turn'), deps)).status).toBe(401);
    expect((await handleVoice(req('speak'), deps)).status).toBe(401);
    expect((await handleVoice(req('other'), deps)).status).toBe(404);
  });
});
