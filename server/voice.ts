import { SpeakRequestSchema, TURN_PROMPT_VERSION, VoiceTurnRequestSchema, buildTurnPrompt, checkTurn } from '../src/shared/voice/turn.js';
import { ApiError, ApiRequest, ok, parse, requireMethod, withErrors } from './http.js';
import { authenticate } from './handlers.js';
import { Deps } from './ports.js';

/**
 * Voice for the patient conversation (docs/VOICE_CONVERSATION.md).
 * - /api/voice/turn: Gemini hears one recorded answer and proposes transcript, reply and follow-up;
 *   everything is checked before it is returned. Requires the caregiver's voice consent.
 * - /api/voice/speak: Gemini speaks a text (questions, replies), including Assamese and Mizo.
 * Audio and transcripts are never stored on the server: the audit log keeps counts only.
 * The patient need not be registered in the cloud; sign-in, consent and daily limits protect these routes.
 */

export const VOICE_TURNS_PER_DAY = 300;
export const VOICE_SPEAKS_PER_DAY = 400;
export const TURN_TIMEOUT_MS = 12_000;
export const SPEAK_TIMEOUT_MS = 15_000;

const startOfDay = (deps: Deps) => {
  const now = deps.now ? deps.now() : new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
};

async function withinLimit(deps: Deps, userId: string, action: string, limit: number) {
  if (await deps.store.countAuditSince(userId, action, startOfDay(deps)) >= limit) {
    throw new ApiError(429, 'daily_limit', 'The daily limit for voice conversation has been reached. SNEHA will use the device voice until tomorrow.');
  }
}

/** POST /api/voice/turn */
export const handleVoiceTurn = (req: ApiRequest, deps: Deps) => withErrors(async () => {
  requireMethod(req, 'POST');
  const user = await authenticate(req, deps);
  const input = parse(VoiceTurnRequestSchema, req.body);
  await withinLimit(deps, user.id, 'voice_turn', VOICE_TURNS_PER_DAY);
  if (!deps.voice) throw new ApiError(503, 'voice_not_configured', 'Voice conversation is not configured on the server');

  let result: { output: unknown; modelId: string };
  try {
    result = await deps.voice.understand({ system: buildTurnPrompt(input), audioBase64: input.audio, mimeType: input.mime_type, timeoutMs: TURN_TIMEOUT_MS });
  } catch (e) {
    throw new ApiError(502, 'voice_failed', `SNEHA could not understand the recording in time: ${e instanceof Error ? e.message : 'error'}`);
  }
  const checked = checkTurn(result.output, input, input.fallback_reply ?? '');
  await deps.store.audit({
    actor_id: user.id, patient_id: null, action: 'voice_turn', entity: 'voice', entity_id: null,
    meta: {
      model: result.modelId, ok: !('error' in checked),
      ...('error' in checked ? {} : { understood: checked.understood, mood: checked.mood, follow_up: Boolean(checked.followUp), reply_source: checked.replySource, notes: checked.notes.length })
    }
  });
  if ('error' in checked) throw new ApiError(502, 'voice_unusable', checked.error);
  return ok({ turn: checked, model_id: result.modelId, prompt_version: TURN_PROMPT_VERSION });
});

/** POST /api/voice/speak */
export const handleVoiceSpeak = (req: ApiRequest, deps: Deps) => withErrors(async () => {
  requireMethod(req, 'POST');
  const user = await authenticate(req, deps);
  const input = parse(SpeakRequestSchema, req.body);
  await withinLimit(deps, user.id, 'voice_speak', VOICE_SPEAKS_PER_DAY);
  if (!deps.voice) throw new ApiError(503, 'voice_not_configured', 'Voice is not configured on the server');
  let audio: { audioBase64: string; mimeType: string };
  try {
    audio = await deps.voice.speak({ text: input.text, timeoutMs: SPEAK_TIMEOUT_MS });
  } catch (e) {
    throw new ApiError(502, 'voice_failed', `SNEHA's voice is not available right now: ${e instanceof Error ? e.message : 'error'}`);
  }
  await deps.store.audit({ actor_id: user.id, patient_id: null, action: 'voice_speak', entity: 'voice', entity_id: null, meta: { model: deps.voice.ttsModelId, chars: input.text.length } });
  return ok({ audio: audio.audioBase64, mime_type: audio.mimeType, model_id: deps.voice.ttsModelId });
});

/**
 * POST /api/voice/:action (turn | speak) from one function file: the Vercel Hobby plan allows
 * at most 12 functions per deployment.
 */
export const handleVoice = (req: ApiRequest, deps: Deps) => {
  if (req.query.action === 'turn') return handleVoiceTurn(req, deps);
  if (req.query.action === 'speak') return handleVoiceSpeak(req, deps);
  return withErrors(async () => { throw new ApiError(404, 'not_found', 'Unknown voice action'); });
};
