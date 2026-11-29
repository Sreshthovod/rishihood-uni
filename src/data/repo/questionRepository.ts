import { PersonalQuestion } from '../../shared/questions/types';
import { SnehaDB } from './db';

export interface AiQuestionConsent {
  patient_id: string;
  /** v1: suggestions a caregiver approves; v2: automatic after safety checks; v3: automatic, as Gemini writes them. */
  statement_version: 'v1' | 'v2' | 'v3';
  given_by: string;
  at: string;
}

/** Last automatic Gemini run for a patient (services/autoQuestions.ts). */
export interface AutoQuestionState {
  day: string;
  fingerprint: string;
  runs: number;
  lastRun: { at: string; accepted: number; dropped: number; error: string | null } | null;
}

const consentKey = (patientId: string) => `ai_question_consent:${patientId}`;
const autoKey = (patientId: string) => `ai_auto_questions:${patientId}`;
const voiceConsentKey = (patientId: string) => `ai_voice_consent:${patientId}`;

/** AI conversation questions and the caregiver's consent, kept on this device. */
export interface QuestionRepository {
  listQuestions(patientId: string): Promise<PersonalQuestion[]>;
  saveQuestions(questions: PersonalQuestion[]): Promise<void>;
  getConsent(patientId: string): Promise<AiQuestionConsent | null>;
  setConsent(consent: AiQuestionConsent | null, patientId: string): Promise<void>;
  /** Consent for the voice conversation (AI_VOICE_CONSENT_V1); same shape. */
  getVoiceConsent(patientId: string): Promise<AiQuestionConsent | null>;
  setVoiceConsent(consent: AiQuestionConsent | null, patientId: string): Promise<void>;
  getAutoState(patientId: string): Promise<AutoQuestionState | null>;
  setAutoState(patientId: string, state: AutoQuestionState): Promise<void>;
  deletePatientData(patientId: string): Promise<void>;
}

export function createDexieQuestionRepository(db: SnehaDB): QuestionRepository {
  return {
    listQuestions: patientId => db.questions.where('patient_id').equals(patientId).toArray(),
    async saveQuestions(questions) { await db.questions.bulkPut(questions); },
    async getConsent(patientId) {
      const row = await db.meta.get(consentKey(patientId));
      return (row?.value as AiQuestionConsent | undefined) ?? null;
    },
    async setConsent(consent, patientId) {
      if (consent) await db.meta.put({ key: consentKey(patientId), value: consent });
      else await db.meta.delete(consentKey(patientId));
    },
    async getVoiceConsent(patientId) {
      const row = await db.meta.get(voiceConsentKey(patientId));
      return (row?.value as AiQuestionConsent | undefined) ?? null;
    },
    async setVoiceConsent(consent, patientId) {
      if (consent) await db.meta.put({ key: voiceConsentKey(patientId), value: consent });
      else await db.meta.delete(voiceConsentKey(patientId));
    },
    async getAutoState(patientId) {
      const row = await db.meta.get(autoKey(patientId));
      return (row?.value as AutoQuestionState | undefined) ?? null;
    },
    async setAutoState(patientId, state) { await db.meta.put({ key: autoKey(patientId), value: state }); },
    async deletePatientData(patientId) {
      await db.transaction('rw', db.questions, db.meta, db.conversation_turns, async () => {
        await db.questions.where('patient_id').equals(patientId).delete();
        await db.meta.delete(consentKey(patientId));
        await db.meta.delete(voiceConsentKey(patientId));
        await db.meta.delete(autoKey(patientId));
        await db.conversation_turns.where('patient_id').equals(patientId).delete();
      });
    }
  };
}
