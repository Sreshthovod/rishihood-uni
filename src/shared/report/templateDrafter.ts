import { DraftOutput } from './validate.js';
import { ClaimKind, EvidenceSnapshot, FactTopic, SectionKey } from './types.js';

export const TEMPLATE_DRAFTER_VERSION = 'template-v1';

const SECTION_FOR: Record<FactTopic, SectionKey> = {
  coverage: 'coverage', activity: 'activity_results', change: 'changes_over_time', observation: 'caregiver_observations',
  plan: 'confounders', technical: 'confounders', limitation: 'limitations'
};

/** Fixed questions; they contain no numbers or claims about the patient. */
const QUESTIONS = [
  'Are the current activity levels and session lengths comfortable for the patient?',
  'Is there anything in the caregiver notes the clinician would like recorded more regularly?',
  'Which activities does the patient seem to enjoy most at home?'
];

/** Deterministic draft: every fact becomes one claim in its section, worded exactly as calculated. */
export function templateDraft(snapshot: EvidenceSnapshot): DraftOutput {
  const sections = new Map<SectionKey, DraftOutput['sections'][number]['claims']>();
  for (const f of snapshot.facts) {
    const key = SECTION_FOR[f.topic];
    const kind: ClaimKind = f.kind;
    sections.set(key, [...(sections.get(key) ?? []), { text: f.text, kind, fact_ids: [f.id] }]);
  }
  sections.set('questions', QUESTIONS.map(text => ({ text, kind: 'interpretation' as const, fact_ids: [] })));
  const order: SectionKey[] = ['coverage', 'activity_results', 'changes_over_time', 'caregiver_observations', 'confounders', 'limitations', 'questions'];
  return { sections: order.filter(k => sections.has(k)).map(key => ({ key, claims: sections.get(key)! })) };
}
