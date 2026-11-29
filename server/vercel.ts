import { createClient } from '@supabase/supabase-js';
import { ApiRequest } from './http.js';
import { Handler } from './handlers.js';
import { Deps } from './ports.js';
import { createSupabaseAuthVerifier, createSupabaseStore } from './supabaseStore.js';
import { createGeminiClient, createGeminiVoice } from './llm/gemini.js';

/** The parts of Vercel's Node request/response objects these functions use. */
interface VercelLikeRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  query: Record<string, string | string[] | undefined>;
  body?: unknown;
}
interface VercelLikeResponse {
  status(code: number): VercelLikeResponse;
  json(body: unknown): void;
  setHeader(name: string, value: string): void;
}

const MAX_BODY_BYTES = 1_000_000;

let cached: Deps | null = null;

/** Server-only configuration. The service-role key must never be exposed to the browser. */
function getDeps(): Deps | null {
  if (cached) return cached;
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  const client = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  // Optional: report drafts by Gemini. Without a key the fixed-rule drafter is used.
  const geminiKey = process.env.GEMINI_API_KEY;
  const model = geminiKey ? createGeminiClient({ apiKey: geminiKey, model: process.env.GEMINI_MODEL }) : null;
  const voice = geminiKey ? createGeminiVoice({
    apiKey: geminiKey,
    listenModels: process.env.GEMINI_VOICE_MODELS?.split(',').map(m => m.trim()).filter(Boolean),
    ttsModels: process.env.GEMINI_TTS_MODEL?.split(',').map(m => m.trim()).filter(Boolean),
    voice: process.env.GEMINI_TTS_VOICE
  }) : null;
  cached = { auth: createSupabaseAuthVerifier(client), store: createSupabaseStore(client), model, voice };
  return cached;
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function vercelRoute(handler: Handler, opts: { maxBodyBytes?: number } = {}) {
  return async (req: VercelLikeRequest, res: VercelLikeResponse) => {
    res.setHeader('Cache-Control', 'no-store');

    const length = Number(first(req.headers['content-length']) ?? 0);
    if (length > (opts.maxBodyBytes ?? MAX_BODY_BYTES)) {
      res.status(413).json({ error: { code: 'payload_too_large', message: 'Request body is too large' } });
      return;
    }

    const deps = getDeps();
    if (!deps) {
      res.status(503).json({ error: { code: 'not_configured', message: 'The cloud backend is not configured' } });
      return;
    }

    const apiReq: ApiRequest = {
      method: req.method ?? 'GET',
      headers: Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k.toLowerCase(), first(v)])),
      query: Object.fromEntries(Object.entries(req.query ?? {}).map(([k, v]) => [k, first(v)])),
      body: req.body
    };
    const result = await handler(apiReq, deps);
    res.status(result.status).json(result.body);
  };
}
