import { createPauseDetector, PauseState } from './pauseDetector';

/**
 * Records one spoken answer with the microphone, stopping after a pause (pauseDetector.ts).
 * The recording stays in memory only: it is sent once for understanding and then discarded.
 */
export type ListenResult =
  | { kind: 'audio'; blob: Blob; mimeType: string; durationMs: number }
  | { kind: 'no_speech' }
  | { kind: 'unavailable'; message: string };

const pickMime = () => {
  const options = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  return typeof MediaRecorder !== 'undefined' ? options.find(m => MediaRecorder.isTypeSupported(m)) ?? '' : '';
};

export function canRecord(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined';
}

/** `signal` cancels (nothing is sent); `finish` ends the answer now (the mic button), keeping what was said. */
export function recordAnswer(opts: { onState?: (s: PauseState) => void; signal?: AbortSignal; finish?: AbortSignal } = {}): Promise<ListenResult> {
  return new Promise(resolve => {
    if (!canRecord()) { resolve({ kind: 'unavailable', message: 'This browser cannot record audio.' }); return; }
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    let settled = false;
    const finish = (r: ListenResult) => {
      if (settled) return;
      settled = true;
      clearInterval(timer);
      stream?.getTracks().forEach(t => t.stop());
      ctx?.close().catch(() => undefined);
      resolve(r);
    };

    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(s => {
      stream = s;
      const mimeType = pickMime();
      const recorder = new MediaRecorder(s, mimeType ? { mimeType } : undefined);
      const chunks: Blob[] = [];
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      const started = Date.now();
      let outcome: PauseState = 'waiting';
      recorder.onstop = () => {
        if (outcome === 'no_speech' || opts.signal?.aborted) finish({ kind: 'no_speech' });
        else finish({ kind: 'audio', blob: new Blob(chunks, { type: recorder.mimeType || mimeType || 'audio/webm' }), mimeType: (recorder.mimeType || mimeType || 'audio/webm'), durationMs: Date.now() - started });
      };
      recorder.start(250);

      ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(s).connect(analyser);
      const data = new Float32Array(analyser.fftSize);
      const detector = createPauseDetector();
      timer = setInterval(() => {
        analyser.getFloatTimeDomainData(data);
        let sum = 0;
        for (const v of data) sum += v * v;
        const state = detector.push(Math.sqrt(sum / data.length), Date.now() - started);
        opts.onState?.(state);
        if (state === 'done' || state === 'no_speech' || state === 'max_length') {
          outcome = state;
          clearInterval(timer);
          if (recorder.state !== 'inactive') recorder.stop();
        }
      }, 100);
      opts.signal?.addEventListener('abort', () => { outcome = 'no_speech'; clearInterval(timer); if (recorder.state !== 'inactive') recorder.stop(); });
      opts.finish?.addEventListener('abort', () => { outcome = detector.heardSpeech ? 'done' : 'no_speech'; clearInterval(timer); if (recorder.state !== 'inactive') recorder.stop(); });
    }).catch(() => finish({ kind: 'unavailable', message: 'The microphone is not available. Please allow microphone access, or tap an answer.' }));
  });
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
