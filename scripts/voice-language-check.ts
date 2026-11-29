/**
 * Voice language check (docs/LANGUAGE_SUPPORT.md): synthetic sentences only, never patient recordings.
 * For each language, Gemini speaks fixed everyday sentences; the audio then goes through the same
 * listening prompt and checks as a real turn. Reports character error rate (CER) and timings.
 *
 *   set -a && . ./.env.local && set +a && npx tsx scripts/voice-language-check.ts
 */
import { createGeminiVoice } from '../server/llm/gemini.js';
import { buildTurnPrompt, checkTurn, VoiceTurnRequest } from '../src/shared/voice/turn.js';
import { QuestionLanguage } from '../src/shared/questions/types.js';

const SENTENCES: Record<QuestionLanguage, { question: string; honorific: string; lines: string[] }> = {
  en: { question: 'Tell me about your morning.', honorific: 'Aita', lines: [
    'I had my tea in the garden this morning.', 'My daughter visits me every Sunday.', 'I like the songs we sing during Bihu.',
    'The river near our village was very wide.', 'We used to make rice cakes together.'] },
  hi: { question: 'अपनी सुबह के बारे में बताइए।', honorific: 'दादी जी', lines: [
    'आज सुबह मैंने बगीचे में चाय पी।', 'मेरी बेटी हर रविवार मुझसे मिलने आती है।', 'मुझे त्योहार के गाने बहुत पसंद हैं।',
    'हमारे गाँव के पास एक बड़ी नदी थी।', 'हम साथ में मिठाई बनाते थे।'] },
  as: { question: 'আপোনাৰ পুৱাটোৰ কথা কওক।', honorific: 'আইতা', lines: [
    'আজি পুৱা মই বাৰীত চাহ খালোঁ।', 'মোৰ জীয়ৰী প্ৰতি দেওবাৰে মোক চাবলৈ আহে।', 'মই বিহুৰ গীত বৰ ভাল পাওঁ।',
    'আমাৰ গাঁৱৰ ওচৰত এখন বহল নদী আছিল।', 'আমি একেলগে পিঠা বনাইছিলোঁ।'] },
  lus: { question: 'I zing chungchang min hrilh teh.', honorific: 'Pi', lines: [
    'Vawiin zingah huanah thingpui ka in.', 'Ka fanu chu Pathianni tin min tlawh thin.', 'Kut hla ka ngaithla duh hle.',
    'Kan khua bulah lui lian tak a awm.', 'Chhang kan siam ho thin.'] }
};

/** Character error rate after removing punctuation and spaces (a rough measure; native review still needed). */
function cer(ref: string, hyp: string): number {
  const norm = (s: string) => s.toLowerCase().normalize('NFC').replace(/[\s\p{P}।]/gu, '');
  const a = [...norm(ref)], b = [...norm(hyp)];
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return a.length ? d[a.length][b.length] / a.length : 0;
}

(async () => {
  const voice = createGeminiVoice({
    apiKey: process.env.GEMINI_API_KEY!,
    listenModels: process.env.GEMINI_VOICE_MODELS?.split(',').map(s => s.trim()).filter(Boolean),
    ttsModels: process.env.GEMINI_TTS_MODEL?.split(',').map(s => s.trim()).filter(Boolean)
  });
  const langs = (process.argv[2]?.split(',') ?? ['en', 'hi', 'as', 'lus']) as QuestionLanguage[];
  for (const lang of langs) {
    const set = SENTENCES[lang];
    const rows: { cer: number; speak: number; listen: number; model: string; safeReply: boolean; followUp: boolean }[] = [];
    let failures = 0;
    for (const line of set.lines.slice(0, Number(process.env.VOICE_CHECK_LINES ?? set.lines.length))) {
      // Free-tier keys allow only a few calls a minute; pace the test so it measures the model, not the quota.
      await new Promise(r => setTimeout(r, Number(process.env.VOICE_CHECK_DELAY_MS ?? 15_000)));
      try {
        let t = Date.now();
        const audio = await voice.speak({ text: line, timeoutMs: 20_000 });
        const speak = Date.now() - t;
        const req: VoiceTurnRequest = {
          consent: true, consent_version: 'v1', audio: audio.audioBase64, mime_type: audio.mimeType, language: lang, honorific: set.honorific,
          question: { text: set.question, topic: null }, previous: [], topics_to_avoid: [], follow_ups_used: 0, max_follow_ups: 1
        };
        t = Date.now();
        const res = await voice.understand({ system: buildTurnPrompt(req), audioBase64: audio.audioBase64, mimeType: audio.mimeType, timeoutMs: 20_000 });
        const listen = Date.now() - t;
        const turn = checkTurn(res.output, req, '');
        if ('error' in turn) { failures++; continue; }
        rows.push({ cer: cer(line, turn.transcript), speak, listen, model: res.modelId, safeReply: turn.replySource === 'model', followUp: Boolean(turn.followUp) });
        console.log(`  ${lang} | heard: ${turn.transcript} | reply: ${turn.reply}${turn.followUp ? ' | follow-up: ' + turn.followUp : ''}`);
      } catch (e) {
        failures++;
        console.log(`  ${lang} | FAILED: ${(e as Error).message}`);
      }
    }
    const avg = (f: (r: (typeof rows)[number]) => number) => rows.length ? rows.reduce((s, r) => s + f(r), 0) / rows.length : NaN;
    console.log(`== ${lang}: ${rows.length}/${set.lines.length} ok, CER ${(avg(r => r.cer) * 100).toFixed(1)}%, speak ${(avg(r => r.speak) / 1000).toFixed(1)} s, listen ${(avg(r => r.listen) / 1000).toFixed(1)} s, model replies used ${rows.filter(r => r.safeReply).length}/${rows.length}, models ${[...new Set(rows.map(r => r.model))].join('+')}, failures ${failures}\n`);
  }
  process.exit(0);
})();
