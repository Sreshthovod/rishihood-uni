import { localDb, questionRepository } from '../../data/repo';
import { sha256Hex } from '../../shared/report/hash';
import { QUESTION_LANGUAGES } from '../../shared/questions/types';
import { currentAccessToken, getCloudApi, isCloudConfigured } from '../cloud/supabaseClient';
import { voiceService } from '../voiceService';
import { SupportedLanguage } from '../../types/sneha';

/**
 * SNEHA's speaking voice. Order: a clip already on this device (instant, works offline) → Gemini's voice
 * (online, signed in, voice consent; this covers Assamese and Mizo, which devices rarely speak) → the
 * device voice → the words on screen (existing voiceService behaviour). Same signature as voiceService.speak.
 */

const VOICE_ID = 'gemini-default';
const MAX_CLIPS = 300;
let audio: HTMLAudioElement | null = null;
let patientId: string | null = null;
let generation = 0;

const clipKey = (language: string, text: string) => sha256Hex(`${language}|${VOICE_ID}|${text}`);
const geminiLanguage = (lang: string) => ((QUESTION_LANGUAGES as readonly string[]).includes(lang) ? lang : null);

function base64ToBlob(b64: string, mime: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/** Whether Gemini's voice and listening may be used now for this patient. */
export async function geminiVoiceAvailable(): Promise<boolean> {
  if (!isCloudConfigured || !patientId || (typeof navigator !== 'undefined' && !navigator.onLine)) return false;
  const [token, consent] = await Promise.all([currentAccessToken(), questionRepository.getVoiceConsent(patientId)]);
  return Boolean(token && consent);
}

async function trimCache() {
  const count = await localDb.voice_cache.count();
  if (count <= MAX_CLIPS) return;
  const oldest = await localDb.voice_cache.orderBy('last_used').limit(count - MAX_CLIPS).primaryKeys();
  await localDb.voice_cache.bulkDelete(oldest);
}

/** A clip of this text, from the device or fetched from Gemini (null when neither is possible). */
async function clipFor(text: string, lang: string): Promise<Blob | null> {
  const language = geminiLanguage(lang);
  if (!language) return null;
  const key = clipKey(language, text);
  const cached = await localDb.voice_cache.get(key);
  const now = new Date().toISOString();
  if (cached) {
    localDb.voice_cache.update(key, { last_used: now }).catch(() => undefined);
    return cached.blob;
  }
  if (!(await geminiVoiceAvailable())) return null;
  const api = await getCloudApi();
  if (!api) return null;
  const res = await api.voiceSpeak(text, language);
  const blob = base64ToBlob(res.audio, res.mime_type);
  await localDb.voice_cache.put({ key, language, text, blob, mime_type: res.mime_type, created_at: now, last_used: now });
  trimCache().catch(() => undefined);
  return blob;
}

export const snehaVoice = {
  /** The patient whose consent decides whether Gemini's voice may be used. */
  setPatient(id: string) { patientId = id; },

  speak(text: string, lang: SupportedLanguage, rate = 0.95, onEnd?: () => void) {
    snehaVoice.stop();
    const mine = ++generation;
    let finished = false;
    const done = () => { if (!finished) { finished = true; onEnd?.(); } };
    clipFor(text, lang).then(blob => {
      if (mine !== generation) return; // stopped or replaced meanwhile
      if (!blob) { voiceService.speak(text, lang, rate, done); return; }
      const url = URL.createObjectURL(blob);
      audio = new Audio(url);
      audio.onended = () => { URL.revokeObjectURL(url); done(); };
      audio.onerror = () => { URL.revokeObjectURL(url); voiceService.speak(text, lang, rate, done); };
      audio.play().catch(() => { URL.revokeObjectURL(url); voiceService.speak(text, lang, rate, done); });
    }).catch(() => { if (mine === generation) voiceService.speak(text, lang, rate, done); });
  },

  stop() {
    generation++;
    if (audio) { audio.onended = null; audio.onerror = null; audio.pause(); audio = null; }
    voiceService.stopSpeaking();
  },

  /** Fetches clips ahead of time (today's questions, hints, fixed phrases) so they play instantly, even offline later. */
  async prefetch(texts: string[], lang: string) {
    for (const text of [...new Set(texts.filter(Boolean))]) {
      try {
        if (!(await geminiVoiceAvailable())) return;
        await clipFor(text, lang);
      } catch { return; } // limits or network: stop quietly; speaking falls back later
    }
  }
};
