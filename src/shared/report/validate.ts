import { z } from 'zod';
import { uuidFrom } from './hash.js';
import { datesIn, numbersIn } from './snapshot.js';
import { CLAIM_KINDS, EvidenceRef, EvidenceSnapshot, ReportClaim, SECTION_KEYS } from './types.js';

/** What any drafter (rules or a language model) must return. */
export const DraftOutputSchema = z.object({
  sections: z.array(z.object({
    key: z.enum(SECTION_KEYS),
    claims: z.array(z.object({
      text: z.string().min(1).max(600),
      kind: z.enum(CLAIM_KINDS),
      fact_ids: z.array(z.string().max(10)).max(20)
    })).max(40)
  })).max(SECTION_KEYS.length)
});
export type DraftOutput = z.infer<typeof DraftOutputSchema>;

/**
 * Wording a report must never contain: diagnoses, staging, clinical scales, decline,
 * medication or treatment advice, and causal claims. Questions may mention none of these either.
 */
const BANNED: { pattern: RegExp; reason: string }[] = [
  { pattern: /\bdiagnos\w*|\bprognos\w*|alzheimer|\bdementia\b|\bmci\b|cognitive impairment/i, reason: 'diagnostic language' },
  { pattern: /\bstage\s*\d|\bstaging\b|\bmmse\b|\bmoca\b|cognitive (score|age|index)|\bnormal range\b|\bbenchmark/i, reason: 'clinical scale, stage or benchmark' },
  { pattern: /\bdeclin\w*|deteriorat\w*|worsen\w*|progress(ion|ing) of/i, reason: 'decline language' },
  { pattern: /prescri\w*|\bdos(e|age)\b|medication change|(start|stop|increase|reduce|change) (the )?(medicine|medication|treatment)|\btreatment\b|\btherap(y|ies)\b/i, reason: 'medication or treatment advice' },
  { pattern: /\bbecause\b|\bdue to\b|caused by|\bcauses?\b|as a result of|\bleads? to\b|\bresult(s|ed)? in\b/i, reason: 'causal claim' }
];

export interface ValidationResult {
  claims: ReportClaim[];
  rejected: { text: string; reasons: string[] }[];
}

/**
 * Checks every drafted claim against the frozen snapshot. A claim is kept only if:
 * - it cites existing facts (required for measured, calculated and caregiver-context claims),
 * - every number and date in it appears in the facts it cites,
 * - it contains no banned wording.
 * Evidence ids come from the cited facts, never from the drafter.
 */
export function validateDraft(raw: unknown, snapshot: EvidenceSnapshot, versionId: string): ValidationResult | { error: string } {
  const parsed = DraftOutputSchema.safeParse(raw);
  if (!parsed.success) return { error: `Draft did not match the report format: ${parsed.error.issues[0]?.message ?? 'invalid'}` };

  const facts = new Map(snapshot.facts.map(f => [f.id, f]));
  const claims: ReportClaim[] = [];
  const rejected: ValidationResult['rejected'] = [];

  for (const section of parsed.data.sections) {
    for (const c of section.claims) {
      const reasons: string[] = [];
      const text = c.text.trim();
      const cited = [...new Set(c.fact_ids)].map(id => facts.get(id));
      if (cited.some(f => !f)) reasons.push('cites a fact that does not exist');
      const known = cited.filter((f): f is NonNullable<typeof f> => Boolean(f));
      if (c.kind !== 'interpretation' && c.kind !== 'limitation' && known.length === 0) reasons.push('factual claim without a cited fact');
      if (c.kind === 'interpretation' && section.key !== 'questions') reasons.push('interpretations are only allowed as questions for the clinician');

      // Wording identical to a trusted fact (e.g. the disclaimer, a quoted caregiver note) is not re-checked.
      const verbatim = known.some(f => f.text === text);
      const allowedNumbers = new Set(known.flatMap(f => f.numbers));
      const allowedDates = new Set([snapshot.period.from, snapshot.period.to, ...known.flatMap(f => datesIn(f.text))]);
      if (!verbatim) {
        const badNumbers = numbersIn(text).filter(n => !allowedNumbers.has(n));
        if (badNumbers.length) reasons.push(`numbers not in the cited facts: ${badNumbers.join(', ')}`);
        const badDates = datesIn(text).filter(d => !allowedDates.has(d));
        if (badDates.length) reasons.push(`dates not in the cited facts: ${badDates.join(', ')}`);
        for (const b of BANNED) if (b.pattern.test(text)) reasons.push(b.reason);
      }

      if (reasons.length) {
        rejected.push({ text, reasons });
        continue;
      }
      const evidence: EvidenceRef[] = [];
      const seen = new Set<string>();
      for (const e of known.flatMap(f => f.evidence)) {
        const key = `${e.type}:${e.id}`;
        if (!seen.has(key)) { seen.add(key); evidence.push(e); }
      }
      claims.push({
        id: uuidFrom(`${versionId}:claim:${claims.length}`), seq: claims.length, section: section.key, kind: c.kind, text,
        fact_ids: known.map(f => f.id), evidence, origin: 'drafter', source_claim_id: null
      });
    }
  }
  if (claims.length === 0) return { error: 'No drafted claim could be checked against the evidence' };

  // Limitations are mandatory: any the drafter left out are added in their exact wording.
  for (const f of snapshot.facts) {
    if (f.kind !== 'limitation' || claims.some(c => c.fact_ids.includes(f.id))) continue;
    claims.push({
      id: uuidFrom(`${versionId}:claim:${claims.length}`), seq: claims.length, section: 'limitations', kind: 'limitation', text: f.text,
      fact_ids: [f.id], evidence: f.evidence, origin: 'drafter', source_claim_id: null
    });
  }
  return { claims, rejected };
}

/** True when a text contains wording a report may not use (exported for caregiver edits). */
export const bannedReasons = (text: string) => BANNED.filter(b => b.pattern.test(text)).map(b => b.reason);
