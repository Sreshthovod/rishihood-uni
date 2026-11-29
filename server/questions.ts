import { GenerateQuestionsSchema } from '../src/shared/schemas.js';
import { buildQuestionPrompt, QUESTION_PROMPT_VERSION } from '../src/shared/questions/prompt.js';
import { checkGenerated } from '../src/shared/questions/validate.js';
import { MODEL_TIMEOUT_MS } from '../src/shared/report/modelDraft.js';
import { ApiError, ApiRequest, ok, parse, requireMethod, withErrors } from './http.js';
import { authenticate } from './handlers.js';
import { Deps } from './ports.js';

export const QUESTION_GENERATIONS_PER_DAY = 20;

/**
 * POST /api/questions/generate — conversation question suggestions from the language model.
 * The caregiver must have consented (AI_QUESTION_CONSENT_V1) to sending the details in `context`.
 * Nothing about the person is stored here: the audit entry records only counts and the model.
 * Suggestions are checked here and again on the device, and a caregiver approves each one before use.
 * The patient does not have to be registered in the cloud yet; sign-in, consent and a daily
 * per-caregiver limit protect the endpoint.
 */
export const handleGenerateQuestions = (req: ApiRequest, deps: Deps) => withErrors(async () => {
  requireMethod(req, 'POST');
  const user = await authenticate(req, deps);
  const input = parse(GenerateQuestionsSchema, req.body);

  const now = deps.now ? deps.now() : new Date();
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
  if (await deps.store.countAuditSince(user.id, 'question_generate', since) >= QUESTION_GENERATIONS_PER_DAY) {
    throw new ApiError(429, 'daily_limit', `Question suggestions are limited to ${QUESTION_GENERATIONS_PER_DAY} a day. Try again tomorrow.`);
  }
  if (!deps.model) throw new ApiError(503, 'model_not_configured', 'No language model is configured on the server');

  let raw: unknown;
  try {
    raw = await deps.model.generateJson({ ...buildQuestionPrompt(input.context, input.count), timeoutMs: MODEL_TIMEOUT_MS, temperature: 0.7 });
  } catch (e) {
    throw new ApiError(502, 'model_failed', `The language model did not suggest questions: ${e instanceof Error ? e.message : 'error'}`);
  }
  const checked = checkGenerated(raw, input.context);
  await deps.store.audit({
    actor_id: user.id, patient_id: null, action: 'question_generate', entity: 'question', entity_id: null,
    meta: { model: deps.model.modelId, accepted: 'error' in checked ? 0 : checked.accepted.length, rejected: 'error' in checked ? 0 : checked.rejected.length }
  });
  if ('error' in checked) throw new ApiError(502, 'model_unusable', checked.error);
  return ok({ accepted: checked.accepted, rejected: checked.rejected, model_id: deps.model.modelId, prompt_version: QUESTION_PROMPT_VERSION });
});
