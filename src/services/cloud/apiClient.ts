import type { z } from 'zod';
import type { ActivityAttemptSchema, ActivitySessionSchema, ConversationTurnSchema, MemorySchema, ObservationSchema, PatientProfileData, PushItemSchema } from '../../shared/schemas';
import type { ModelFact } from '../../shared/report/modelDraft';
import type { QuestionContext } from '../../shared/questions/types';
import type { CheckedTurn, VoiceTurnRequest } from '../../shared/voice/turn';

export type PushItem = z.infer<typeof PushItemSchema>;
export type PushResult = { index: number; id: string } & (
  | { status: 'applied' | 'duplicate'; version?: number }
  | { status: 'conflict'; server: unknown }
  | { status: 'rejected'; code: string; message: string }
);
export interface PullResponse {
  patient: (RemotePatient & { time_zone: string }) | null;
  sessions: z.infer<typeof ActivitySessionSchema>[];
  attempts: z.infer<typeof ActivityAttemptSchema>[];
  observations: (z.infer<typeof ObservationSchema> & { author_id: string; entered_at: string })[];
  memories: (z.infer<typeof MemorySchema> & { version: number; updated_at: string })[];
  /** Missing on servers older than the voice conversation release. */
  conversation_turns?: z.infer<typeof ConversationTurnSchema>[];
  cursor: string;
  has_more: boolean;
}

export interface RemotePatient {
  id: string;
  profile: PatientProfileData;
  is_demo: boolean;
  version: number;
  updated_at: string;
  role?: 'owner' | 'caregiver' | 'clinician_viewer';
}

/** Error from /api (or the network), with the server's error code when there is one. */
export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
  }
}

interface ApiClientDeps {
  getAccessToken: () => Promise<string | null>;
  fetch: typeof fetch;
  baseUrl?: string;
  /** Called with the server's clock (from the Date header) after each response, to detect device clock drift. */
  onServerTime?: (serverMs: number, deviceMs: number) => void;
}

export function createApiClient({ getAccessToken, fetch: doFetch, baseUrl = '', onServerTime }: ApiClientDeps) {
  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const token = await getAccessToken();
    if (!token) throw new ApiClientError(401, 'unauthenticated', 'Sign in to use cloud features');

    let res: Response;
    try {
      res = await doFetch(`${baseUrl}${path}`, {
        method,
        headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
        body: body === undefined ? undefined : JSON.stringify(body)
      });
    } catch {
      throw new ApiClientError(0, 'network', 'Could not reach the SNEHA server. Check the internet connection.');
    }

    const serverDate = Date.parse(res.headers?.get?.('date') ?? '');
    if (onServerTime && !Number.isNaN(serverDate)) onServerTime(serverDate, Date.now());
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      const err = payload?.error;
      throw new ApiClientError(res.status, err?.code ?? 'http_error', err?.message ?? `Request failed (${res.status})`, err?.details);
    }
    return payload as T;
  }

  return {
    getMe: () => request<{ user: { id: string; email: string | null }; patients: RemotePatient[] }>('GET', '/api/me'),
    createPatient: (id: string, profile: PatientProfileData, timeZone?: string) =>
      request<{ patient: RemotePatient }>('POST', '/api/patients', { id, profile, ...(timeZone ? { time_zone: timeZone } : {}) }),
    getPatient: (id: string) => request<{ patient: RemotePatient }>('GET', `/api/patients/${encodeURIComponent(id)}`),
    updatePatient: (id: string, baseVersion: number, profile: PatientProfileData, timeZone?: string) =>
      request<{ patient: RemotePatient }>('PATCH', `/api/patients/${encodeURIComponent(id)}`, { base_version: baseVersion, profile, ...(timeZone ? { time_zone: timeZone } : {}) }),
    /** Upload records (≤100); each item gets its own result (applied, duplicate, conflict or rejected). */
    push: (patientId: string, items: PushItem[]) =>
      request<{ results: PushResult[] }>('POST', '/api/sync/push', { patient_id: patientId, items }),
    /** Records changed after `since` (the cursor from the previous pull). */
    pull: (patientId: string, since: string) =>
      request<PullResponse>('GET', `/api/sync/pull?patient_id=${encodeURIComponent(patientId)}&since=${encodeURIComponent(since)}`),
    /** Language-model draft from coded report facts (see src/shared/report/modelDraft.ts). */
    modelDraft: (patientId: string, period: { from: string; to: string }, facts: ModelFact[]) =>
      request<{ output: unknown; model_id: string }>('POST', '/api/reports/draft', { patient_id: patientId, period, facts }),
    /** SNEHA's spoken voice for a text (Gemini TTS). */
    voiceSpeak: (text: string, language: string) =>
      request<{ audio: string; mime_type: string; model_id: string }>('POST', '/api/voice/speak', { text, language }),
    /** One spoken answer: Gemini hears it and proposes a checked reply (caregiver voice consent required). */
    voiceTurn: (body: Omit<VoiceTurnRequest, 'consent' | 'consent_version'>) =>
      request<{ turn: CheckedTurn; model_id: string; prompt_version: string }>('POST', '/api/voice/turn', { consent: true, consent_version: 'v1', ...body }),
    /** Conversation and picture questions; the caller must hold the caregiver's consent (AI_QUESTION_CONSENT_V1, V2 or V3). */
    generateQuestions: (context: QuestionContext, count: number, consentVersion: 'v1' | 'v2' | 'v3' = 'v1') =>
      request<{ accepted: unknown[]; rejected: { text: string; reasons: string[] }[]; model_id: string; prompt_version: string }>(
        'POST', '/api/questions/generate', { consent: true, consent_version: consentVersion, count, context })
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
