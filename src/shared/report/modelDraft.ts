import { templateDraft, TEMPLATE_DRAFTER_VERSION } from './templateDrafter.js';
import { validateDraft } from './validate.js';
import { DrafterInfo, EvidenceSnapshot, SECTION_KEYS } from './types.js';

/**
 * Drafting with a language model, behind checks that do not trust it:
 * - the model sees only coded facts (fact id, kind, topic and the fact's wording without any
 *   caregiver free text) — no names, photos, notes or record ids;
 * - its output must match the draft schema and pass validateDraft against the frozen snapshot;
 * - on any failure (not configured, error, timeout, unusable output) the fixed-rule drafter is used,
 *   and the reason is recorded on the version.
 */

export const PROMPT_VERSION = 'report-draft-v1';
/** A real draft took about 20 s; the report API functions may run for 60 s (vercel.json). */
export const MODEL_TIMEOUT_MS = 40_000;

/** A language model that returns JSON. Implementations live on the server (keys never reach the browser). */
export interface ModelClient {
  readonly modelId: string;
  /** temperature: 0 (default) for reports; higher for varied wording such as conversation questions. */
  generateJson(request: { system: string; user: string; timeoutMs: number; temperature?: number }): Promise<unknown>;
}

export interface ModelFact {
  id: string;
  kind: string;
  topic: string;
  text: string;
}

/** The only patient information a model receives. */
export const modelFacts = (snapshot: EvidenceSnapshot): ModelFact[] =>
  snapshot.facts.map(f => ({ id: f.id, kind: f.kind, topic: f.topic, text: f.model_text }));

export function buildDraftPrompt(facts: ModelFact[], period: { from: string; to: string }) {
  const system = [
    'You draft a short report for a clinician about an older adult\'s practice with memory activities in the SNEHA app.',
    'You may only restate the facts you are given. Rules:',
    '- Every claim must list the ids of the facts it is based on in "fact_ids".',
    '- Use only numbers and dates that appear in the facts you cite. Do not calculate new numbers.',
    '- Do not diagnose, name conditions, stage, score, benchmark, or say anything is declining or improving.',
    '- Do not suggest medication, dosage or treatment, and do not say what caused anything.',
    '- If there is not enough evidence for something, say so plainly.',
    `- Use these section keys only: ${SECTION_KEYS.join(', ')}.`,
    '- Claim kinds: "measured" or "calculated" for activity results, "caregiver_context" for caregiver notes,',
    '  "limitation" for limitations, "interpretation" only for neutral questions in the "questions" section.',
    'Return JSON: {"sections":[{"key":"...","claims":[{"text":"...","kind":"...","fact_ids":["F1"]}]}]}'
  ].join('\n');
  const user = JSON.stringify({ period, facts });
  return { system, user };
}

export interface DraftResult {
  output: unknown;
  drafter: DrafterInfo;
}

export const templateDrafter = (snapshot: EvidenceSnapshot, fallbackReason?: string): DraftResult => ({
  output: templateDraft(snapshot),
  drafter: { kind: 'template', model_id: null, prompt_version: TEMPLATE_DRAFTER_VERSION, ...(fallbackReason ? { fallback_reason: fallbackReason } : {}) }
});

/** Model output for the given facts, or the reason it cannot be used. Shared by the browser and the server. */
export async function requestModelDraft(model: ModelClient, facts: ModelFact[], period: { from: string; to: string }, timeoutMs = MODEL_TIMEOUT_MS) {
  const prompt = buildDraftPrompt(facts, period);
  return model.generateJson({ ...prompt, timeoutMs });
}

/** Drafts with the model when one is given, else (or on failure) with the fixed rules. Never throws. */
export async function draftReport(snapshot: EvidenceSnapshot, model: ModelClient | null, opts: { requested: boolean; timeoutMs?: number }): Promise<DraftResult> {
  if (!opts.requested) return templateDrafter(snapshot);
  if (!model) return templateDrafter(snapshot, 'No language model is configured on the server.');
  let output: unknown;
  try {
    output = await requestModelDraft(model, modelFacts(snapshot), snapshot.period, opts.timeoutMs);
  } catch (e) {
    return templateDrafter(snapshot, `The language model did not respond (${e instanceof Error ? e.message : 'error'}).`);
  }
  const checked = validateDraft(output, snapshot, 'probe');
  if ('error' in checked) return templateDrafter(snapshot, `The language model's draft could not be used: ${checked.error}.`);
  return { output, drafter: { kind: 'ai_model', model_id: model.modelId, prompt_version: PROMPT_VERSION } };
}
