import { ModelClient } from '../../src/shared/report/modelDraft.js';
import type { VoiceModel } from '../../src/shared/voice/turn.js';

/**
 * Google Gemini through its REST API (generateContent), server-side only.
 * Configure with GEMINI_API_KEY and optionally GEMINI_MODEL; the key never reaches the browser
 * and is never logged. Only coded report facts are sent (see src/shared/report/modelDraft.ts).
 */

// gemini-2.5-flash is no longer offered to new API keys (Google, 2026-10).
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash';
/**
 * Text: tried in order when the main model is busy (503/429 after its retry) or too slow. Google's
 * overloads are per model, so another model usually answers (all three answered in ≤ 5 s, 2026-10-24).
 */
export const DEFAULT_TEXT_FALLBACK_MODELS = ['gemini-3.6-flash', 'gemini-3.5-flash-lite'];
/** Time kept for the fallback models when the main model is slow. */
const FALLBACK_RESERVE_MS = 12_000;
/** Listening: the fast model first, a second model when it is busy (synthetic tests 2026-10-23: CER 0–0.8% en/hi/as). */
export const DEFAULT_LISTEN_MODELS = ['gemini-flash-lite-latest', 'gemini-3.1-flash-lite'];
/**
 * Speaking: both list Assamese, Mizo, Hindi, Bangla and English (official docs, 2026-10). The second is used
 * when the first is busy or out of quota (the free tier allowed only 10 lite-TTS requests a day, 2026-10-23).
 */
export const DEFAULT_TTS_MODELS = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];
export const DEFAULT_TTS_VOICE = 'Kore';
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal }) => Promise<{
  ok: boolean; status: number; json(): Promise<unknown>;
}>;

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string; inlineData?: { mimeType?: string; data?: string } }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
}

const validName = (name: string, what: string) => {
  if (!/^[a-z0-9.\-]+$/i.test(name)) throw new Error(`${what} is not a valid model name`);
  return name;
};

/** Thrown for "busy" answers, so a caller can try another model. */
class Busy extends Error {}

/**
 * One generateContent call with a hard deadline. Node's fetch does not always stop when aborted
 * (seen: a stalled answer ran for 11 minutes), so the deadline is enforced by a separate timer as well.
 * "Overloaded" (503) and "too many requests" (429) are usually brief: one retry after a pause.
 */
async function call(doFetch: FetchLike, apiKey: string, model: string, body: unknown, timeoutMs: number, retryDelayMs: number): Promise<GeminiResponse> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Busy(`model did not answer within ${Math.round(timeoutMs / 1000)} s`));
    }, timeoutMs);
  });
  const work = (async () => {
    const send = () => doFetch(`${ENDPOINT}/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal: controller.signal
    });
    let res = await send();
    if ((res.status === 503 || res.status === 429) && !controller.signal.aborted) {
      await new Promise(r => setTimeout(r, retryDelayMs));
      if (!controller.signal.aborted) res = await send();
    }
    if (res.status === 503 || res.status === 429) throw new Busy(`model service answered HTTP ${res.status}`);
    if (!res.ok) throw new Error(`model service answered HTTP ${res.status}`);
    const parsed = (await res.json()) as GeminiResponse;
    if (parsed.promptFeedback?.blockReason) throw new Error(`model refused the request (${parsed.promptFeedback.blockReason})`);
    return parsed;
  })();
  work.catch(() => undefined); // a late failure after the deadline must not crash the process
  try {
    return await Promise.race([work, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

const textOf = (r: GeminiResponse) => r.candidates?.[0]?.content?.parts?.map(p => p.text ?? '').join('') ?? '';

function parseJson(r: GeminiResponse): unknown {
  const text = textOf(r);
  if (!text) throw new Error(`model returned no text (${r.candidates?.[0]?.finishReason ?? 'no candidate'})`);
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('model returned text that is not JSON');
  }
}

export function createGeminiClient(opts: { apiKey: string; model?: string; fallbackModels?: string[]; fetch?: FetchLike; retryDelayMs?: number }): ModelClient {
  const model = validName(opts.model?.trim() || DEFAULT_GEMINI_MODEL, 'GEMINI_MODEL');
  const models = [model, ...(opts.fallbackModels ?? DEFAULT_TEXT_FALLBACK_MODELS).map(m => validName(m.trim(), 'fallback model'))]
    .filter((m, i, all) => all.indexOf(m) === i);
  const doFetch: FetchLike = opts.fetch ?? ((url, init) => fetch(url, init));
  return {
    modelId: model,
    async generateJson({ system, user, timeoutMs, temperature = 0 }) {
      const started = Date.now();
      let last: Error = new Error('no model configured');
      for (let i = 0; i < models.length; i++) {
        const left = timeoutMs - (Date.now() - started);
        if (i > 0 && left < 1500) break;
        // The main model gets most of the time; some is kept for a fallback when there is one
        const budget = i < models.length - 1 ? Math.min(left, Math.max(Math.round(timeoutMs * 0.6), left - FALLBACK_RESERVE_MS)) : left;
        try {
          const res = await call(doFetch, opts.apiKey, models[i], {
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: 'user', parts: [{ text: user }] }],
            generationConfig: { temperature, responseMimeType: 'application/json' }
          }, budget, opts.retryDelayMs ?? 1500);
          return parseJson(res);
        } catch (e) {
          last = e instanceof Error ? e : new Error('model error');
          if (!(e instanceof Busy)) throw last; // only "busy" or "too slow" moves on to another model
        }
      }
      throw last;
    }
  };
}

/**
 * Voice: Gemini listens to a short recorded answer (audio in, JSON out) and speaks text (TTS, WAV out).
 * Listening tries each model in order within the time limit, moving on when one is busy or slow.
 */
export function createGeminiVoice(opts: {
  apiKey: string; listenModels?: string[]; ttsModel?: string; ttsModels?: string[]; voice?: string; fetch?: FetchLike; retryDelayMs?: number;
}): VoiceModel {
  const listenModels = (opts.listenModels?.length ? opts.listenModels : DEFAULT_LISTEN_MODELS).map(m => validName(m.trim(), 'GEMINI_VOICE_MODELS'));
  const ttsModels = (opts.ttsModels?.length ? opts.ttsModels : opts.ttsModel?.trim() ? [opts.ttsModel] : DEFAULT_TTS_MODELS)
    .map(m => validName(m.trim(), 'GEMINI_TTS_MODEL'));
  const voice = (opts.voice?.trim() || DEFAULT_TTS_VOICE).replace(/[^A-Za-z]/g, '') || DEFAULT_TTS_VOICE;
  const doFetch: FetchLike = opts.fetch ?? ((url, init) => fetch(url, init));
  const retryDelay = opts.retryDelayMs ?? 800;

  return {
    listenModelIds: listenModels,
    ttsModelId: ttsModels[0],
    async understand({ system, audioBase64, mimeType, timeoutMs, temperature = 0.4 }) {
      const started = Date.now();
      let last: Error = new Error('no listening model configured');
      for (let i = 0; i < listenModels.length; i++) {
        const left = timeoutMs - (Date.now() - started);
        if (left < 1500) break;
        // Leave time for the fallback model if there is one
        const budget = i < listenModels.length - 1 ? Math.min(left, Math.round(timeoutMs * 0.6)) : left;
        try {
          const res = await call(doFetch, opts.apiKey, listenModels[i], {
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: 'user', parts: [{ inlineData: { mimeType, data: audioBase64 } }] }],
            generationConfig: { temperature, responseMimeType: 'application/json' }
          }, budget, retryDelay);
          return { output: parseJson(res), modelId: listenModels[i] };
        } catch (e) {
          last = e instanceof Error ? e : new Error('model error');
          if (!(e instanceof Busy)) throw last;
        }
      }
      throw last;
    },
    async speak({ text, timeoutMs }) {
      const started = Date.now();
      let last: Error = new Error('no speaking model configured');
      for (const model of ttsModels) {
        const left = timeoutMs - (Date.now() - started);
        if (left < 1500) break;
        try {
          const res = await call(doFetch, opts.apiKey, model, {
            contents: [{ parts: [{ text }] }],
            generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } }
          }, left, retryDelay);
          const audio = res.candidates?.[0]?.content?.parts?.find(p => p.inlineData?.data)?.inlineData;
          if (!audio?.data) throw new Error(`model returned no audio (${res.candidates?.[0]?.finishReason ?? 'no candidate'})`);
          return { audioBase64: audio.data, mimeType: audio.mimeType || 'audio/wav' };
        } catch (e) {
          last = e instanceof Error ? e : new Error('model error');
          if (!(e instanceof Busy)) throw last;
        }
      }
      throw last;
    }
  };
}
