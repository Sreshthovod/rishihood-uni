import { SupportedLanguage } from '../types/sneha';
import { LOCALE_PACKS } from '../locale/registry';
import { matchVoice, silentReadingMs } from './voiceMatching';

export type SpeechStatus = { lang: SupportedLanguage; status: 'spoken' | 'no_voice' };

class VoiceService {
  private synth: SpeechSynthesis | null = null;
  private audioCtx: AudioContext | null = null;
  private voices: SpeechSynthesisVoice[] = [];
  private currentRecognition: any = null;
  private currentAudio: HTMLAudioElement | null = null;
  private speakTimeout: any = null;
  private statusListeners = new Set<(s: SpeechStatus) => void>();

  /** Notified when text is spoken, or could not be because the device has no voice for the language. */
  public onSpeechStatus(listener: (s: SpeechStatus) => void): () => void {
    this.statusListeners.add(listener);
    return () => { this.statusListeners.delete(listener); };
  }

  private emitStatus(s: SpeechStatus) {
    this.statusListeners.forEach(l => l(s));
  }

  /** 'unknown' until the browser has loaded its voice list. */
  public hasVoiceFor(lang: SupportedLanguage): 'yes' | 'no' | 'unknown' {
    if (!this.synth) return 'no';
    if (!this.voices.length) this.loadVoices();
    if (!this.voices.length) return 'unknown';
    return matchVoice(this.voices, this.getLangTag(lang)) ? 'yes' : 'no';
  }

  constructor() {
    if (typeof window !== 'undefined') {
      if ('speechSynthesis' in window) {
        this.synth = window.speechSynthesis;
        this.loadVoices();
        if (this.synth.onvoiceschanged !== undefined) {
          this.synth.onvoiceschanged = () => this.loadVoices();
        }
      }
    }
  }

  private loadVoices() {
    if (!this.synth) return;
    this.voices = this.synth.getVoices();
  }

  /**
   * Play high-definition real human neural audio recording directly.
   * Resolves true if playback started successfully, false if blocked/failed.
   */
  public playAudioFile(url: string, onEnd?: () => void): Promise<boolean> {
    return new Promise((resolve) => {
      // Cleanly stop any existing speech before starting a new audio file
      this.stopSpeaking();

      try {
        const audio = new Audio(url);
        this.currentAudio = audio;
        let endedCalled = false;

        audio.onended = () => {
          if (!endedCalled) {
            endedCalled = true;
            this.currentAudio = null;
            if (onEnd) onEnd();
          }
        };

        audio.onerror = () => {
          this.currentAudio = null;
          resolve(false);
        };

        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              // Audio has successfully started playing
              resolve(true);
            })
            .catch((err) => {
              console.warn('Audio playback not allowed or failed:', err);
              if (this.currentAudio === audio) {
                this.currentAudio = null;
              }
              resolve(false);
            });
        } else {
          resolve(true);
        }
      } catch (err) {
        console.warn('Audio init error:', err);
        this.currentAudio = null;
        resolve(false);
      }
    });
  }

  public getLangTag(lang: SupportedLanguage): string {
    switch (lang) {
      case 'as': return 'as-IN'; // Assamese
      case 'mni': return 'mni-IN'; // Manipuri
      case 'brx': return 'brx-IN'; // Bodo
      case 'kha': return 'kha-IN'; // Khasi
      case 'lus': return 'lus-IN'; // Mizo
      case 'ne': return 'ne-NP'; // Nepali
      case 'hi': return 'hi-IN';
      case 'ta': return 'ta-IN';
      case 'te': return 'te-IN';
      case 'bn': return 'bn-IN';
      case 'mr': return 'mr-IN';
      case 'kn': return 'kn-IN';
      case 'gu': return 'gu-IN';
      case 'ml': return 'ml-IN';
      default: return 'en-IN';
    }
  }

  /**
   * Recogniser tag for a language (see locale/registry.ts). Some languages use another
   * language's recogniser as an untested approximation; the registry marks these as "proxy".
   */
  public getRecognitionLangTag(lang: SupportedLanguage): string {
    return (LOCALE_PACKS[lang] ?? LOCALE_PACKS.en).speech.recognitionTag;
  }

  /**
   * Unlock AudioContext on initial user gesture (required by Chrome autoplay policy)
   */
  public initAudioContext(): void {
    try {
      if (!this.audioCtx) {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          this.audioCtx = new AudioCtx();
        }
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
    } catch (e) {
      console.warn('AudioContext init error:', e);
    }
  }

  /**
   * Elderly-soothing pleasant chime sound using Web Audio API
   */
  public playComfortChime(type: 'success' | 'gentle' | 'reminder' | 'voice_start' = 'success'): void {
    try {
      this.initAudioContext();
      if (!this.audioCtx) return;

      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

      osc.type = 'sine';

      if (type === 'voice_start') {
        // Soft double chirp to signal microphone is active
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(780, now + 0.12);
      } else if (type === 'success') {
        // Harmonious victory chime (E5 -> G#5)
        osc.frequency.setValueAtTime(659.25, now);
        osc.frequency.exponentialRampToValueAtTime(830.61, now + 0.15);
      } else if (type === 'reminder') {
        // Melodious temple bell chime (A4 -> C#5)
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(554.37, now + 0.2);
      } else {
        // Gentle soft reassurance tone
        osc.frequency.setValueAtTime(523.25, now);
      }

      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start(now);
      osc.stop(now + 0.5);
    } catch (e) {
      console.warn('Audio chime playback omitted:', e);
    }
  }

  /**
   * Real human neural speech engine with audio file playback and natural voice fallbacks
   */
  public speak(
    text: string, 
    lang: SupportedLanguage = 'en', 
    rate: number = 0.95,
    onEnd?: () => void,
    audioUrl?: string
  ): Promise<void> {
    return new Promise(async (resolve) => {
      // 1. Immediately kill any playing or pending speech
      this.stopSpeaking();
      this.initAudioContext();

      // 2. Try studio human neural audio file first if provided
      if (audioUrl) {
        const played = await this.playAudioFile(audioUrl, () => {
          if (onEnd) onEnd();
          resolve();
        });
        if (played) {
          // Studio audio playback successfully started!
          // NEVER fall through to SpeechSynthesis.
          return;
        }
      }

      if (!this.synth) {
        console.warn('SpeechSynthesis is not supported on this browser');
        if (onEnd) onEnd();
        resolve();
        return;
      }

      // Chrome speech resume fix
      if (this.synth.paused) {
        this.synth.resume();
      }

      // Cancel synth queue before scheduling new utterance
      this.synth.cancel();

      this.speakTimeout = setTimeout(() => {
        this.speakTimeout = null;
        if (!this.synth) return;

        const utterance = new SpeechSynthesisUtterance(text);
        const targetLangTag = this.getLangTag(lang);
        utterance.lang = targetLangTag;
        utterance.rate = Math.max(0.85, Math.min(1.05, rate)); // Gentle elderly pace
        utterance.pitch = 1.02; // Warm pitch

        if (!this.voices.length) {
          this.loadVoices();
        }

        // Only a voice for this language may read the text; borrowing another language's voice mispronounces it.
        const matchedVoice = this.voices.length ? matchVoice(this.voices, targetLangTag) : null;
        if (this.voices.length && !matchedVoice) {
          this.emitStatus({ lang, status: 'no_voice' });
          this.speakTimeout = setTimeout(() => {
            this.speakTimeout = null;
            if (onEnd) onEnd();
            resolve();
          }, silentReadingMs(text));
          return;
        }
        if (matchedVoice) utterance.voice = matchedVoice;
        this.emitStatus({ lang, status: 'spoken' });

        let finished = false;
        const finish = () => {
          if (!finished) {
            finished = true;
            if (onEnd) onEnd();
            resolve();
          }
        };

        utterance.onend = finish;
        utterance.onerror = (e) => {
          console.warn('TTS utterance event:', e);
          finish();
        };

        // Safety fallback timeout
        const maxWaitMs = Math.max(4000, text.length * 120);
        setTimeout(() => {
          finish();
        }, maxWaitMs);

        try {
          this.synth.speak(utterance);
        } catch (err) {
          console.error('SpeechSynthesis.speak failed:', err);
          finish();
        }
      }, 50);
    });
  }

  public stopSpeaking(): void {
    if (this.speakTimeout) {
      clearTimeout(this.speakTimeout);
      this.speakTimeout = null;
    }
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
        this.currentAudio.onended = null;
        this.currentAudio.onerror = null;
        this.currentAudio.src = '';
      } catch (_) {}
      this.currentAudio = null;
    }
    if (this.synth) {
      try {
        this.synth.cancel();
      } catch (e) {
        // Ignore
      }
    }
  }

  public isRecognitionSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  }

  /**
   * Start Speech-to-Text Recognition with dynamic instance creation and robust fallbacks
   */
  public startListening(
    lang: SupportedLanguage,
    onResult: (transcript: string, isFinal: boolean) => void,
    onError: (err: string) => void,
    onEnd: () => void
  ): boolean {
    this.stopListening();
    this.initAudioContext();
    this.playComfortChime('voice_start');

    // Trigger microphone permission prompt if needed
    if (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices.getUserMedia({ audio: true }).catch((permErr) => {
        console.warn('getUserMedia mic prompt check:', permErr);
      });
    }

    const SpeechRecognitionClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionClass) {
      onError('Microphone speech recognition is not supported in this browser. You can tap the voice prompts below or type to converse with SNEHA.');
      onEnd();
      return false;
    }

    try {
      const recognition = new SpeechRecognitionClass();
      this.currentRecognition = recognition;

      recognition.lang = this.getRecognitionLangTag(lang);
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 3;

      recognition.onresult = (event: any) => {
        let interim = '';
        let final = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            final += event.results[i][0].transcript;
          } else {
            interim += event.results[i][0].transcript;
          }
        }
        if (final) {
          onResult(final, true);
        } else if (interim) {
          onResult(interim, false);
        }
      };

      recognition.onerror = (event: any) => {
        console.warn('SpeechRecognition error:', event.error);
        if (event.error === 'language-not-supported' && recognition.lang !== 'en-IN') {
          try {
            recognition.lang = 'en-IN';
            recognition.start();
            return;
          } catch (_) {}
        }

        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          onError('Microphone access was denied. Please allow microphone permissions in browser settings, or tap quick prompts below.');
        } else if (event.error === 'no-speech') {
          onError('No speech was detected. Please try tapping the microphone again and speak clearly.');
        } else {
          onError(`Voice notice: ${event.error || 'Check microphone'}`);
        }
      };

      recognition.onend = () => {
        this.currentRecognition = null;
        onEnd();
      };

      recognition.start();
      return true;
    } catch (err: any) {
      console.error('Error starting speech recognition:', err);
      onError(err.message || 'Could not start microphone');
      onEnd();
      return false;
    }
  }

  public stopListening(): void {
    if (this.currentRecognition) {
      try {
        this.currentRecognition.stop();
      } catch (e) {
        // Ignore
      }
      this.currentRecognition = null;
    }
  }
}

export const voiceService = new VoiceService();
