import { RegionalThemeId } from '../types/regionalTheme';
import { SupportedLanguage } from '../types/sneha';

export interface VoiceOptionHandler {
  label: string;
  badgeIndex?: number; // 1, 2, 3, 4
  action: () => void;
  keywords: string[];
}

export interface VoiceCommandListener {
  onCommandRecognized?: (command: string, feedback: string) => void;
  onListeningStateChange?: (isListening: boolean) => void;
}

class VoiceCommandService {
  private activeOptions: VoiceOptionHandler[] = [];
  private activeGlobalHandlers: Map<string, () => void> = new Map();
  private listeners: Set<VoiceCommandListener> = new Set();
  private currentScreenPrompt: string = '';

  public registerScreenOptions(options: VoiceOptionHandler[], screenPrompt?: string) {
    this.activeOptions = options;
    if (screenPrompt) {
      this.currentScreenPrompt = screenPrompt;
    }
  }

  public clearScreenOptions() {
    this.activeOptions = [];
    this.currentScreenPrompt = '';
  }

  public getCurrentScreenPrompt(): string {
    return this.currentScreenPrompt;
  }

  public registerGlobalHandler(commandKey: string, handler: () => void) {
    this.activeGlobalHandlers.set(commandKey, handler);
  }

  public addListener(listener: VoiceCommandListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public notifyListeningState(isListening: boolean) {
    this.listeners.forEach(l => l.onListeningStateChange && l.onListeningStateChange(isListening));
  }

  /**
   * Process a speech transcript from Web Speech Recognition
   * Returns: { handled: boolean, feedback: string, type: string }
   */
  public processTranscript(
    transcript: string, 
    onThemeChange?: (theme: RegionalThemeId) => void,
    onLangChange?: (lang: SupportedLanguage) => void
  ): { handled: boolean; feedback: string; actionName?: string } {
    const clean = transcript.trim().toLowerCase();
    if (!clean) return { handled: false, feedback: '' };

    console.log('[VoiceCommandService] Processing utterance:', clean);

    // 1. Check for Repeat / Read Aloud commands
    const repeatWords = ['repeat', 'say again', 'read again', 'speak again', 'malli cheppu', 'dobara bolo', 'phir se', 'meendum sollu', 'inondhu sala', 'bolo', 'cheppu', 'sollu', 'read screen', 'padho'];
    if (repeatWords.some(w => clean.includes(w))) {
      const handler = this.activeGlobalHandlers.get('repeat');
      if (handler) {
        handler();
        this.notifyRecognized(clean, 'Repeating for you');
        return { handled: true, feedback: 'Repeating question aloud', actionName: 'repeat' };
      }
    }

    // 1b. Check for Background Video controls
    if (clean.includes('pause video') || clean.includes('stop video') || clean.includes('freeze video')) {
      const handler = this.activeGlobalHandlers.get('pause_video');
      if (handler) {
        handler();
        this.notifyRecognized(clean, 'Paused background video');
        return { handled: true, feedback: 'Background video paused', actionName: 'pause_video' };
      }
    }
    if (clean.includes('play video') || clean.includes('start video') || clean.includes('resume video')) {
      const handler = this.activeGlobalHandlers.get('play_video');
      if (handler) {
        handler();
        this.notifyRecognized(clean, 'Playing scenic video');
        return { handled: true, feedback: 'Playing scenic video', actionName: 'play_video' };
      }
    }
    if (clean.includes('hide video') || clean.includes('show video') || clean.includes('toggle video')) {
      const handler = this.activeGlobalHandlers.get('toggle_video');
      if (handler) {
        handler();
        this.notifyRecognized(clean, 'Toggling background video');
        return { handled: true, feedback: 'Toggled background video', actionName: 'toggle_video' };
      }
    }

    // 2. Check for Theme Switch commands
    const themeMatches: { id: RegionalThemeId; keywords: string[] }[] = [
      { id: 'assam', keywords: ['assam', 'assamese', 'gamosa', 'muga', 'bihu', 'guwahati', 'asomi', 'deuta'] },
      { id: 'manipur', keywords: ['manipur', 'manipuri', 'meitei', 'imphal', 'loktak', 'phanek', 'ipa'] },
      { id: 'meghalaya', keywords: ['meghalaya', 'khasi', 'shillong', 'garo', 'jaintia', 'cherrapunji', 'bah'] },
      { id: 'mizoram', keywords: ['mizoram', 'mizo', 'aizawl', 'puan', 'ka pu'] },
      { id: 'nagaland', keywords: ['nagaland', 'naga', 'kohima', 'hornbill', 'dimapur'] },
      { id: 'sikkim', keywords: ['sikkim', 'gangtok', 'kanchenjunga', 'nepali', 'himalaya', 'buwa'] },
      { id: 'telugu', keywords: ['telugu', 'andhra', 'telangana', 'lepakshi', 'muggu', 'pochampally'] },
      { id: 'tamil', keywords: ['tamil', 'chennai', 'kanjeevaram', 'madurai', 'dravidian'] },
      { id: 'hindi', keywords: ['hindi', 'north', 'rajasthan', 'royal', 'marigold', 'jaali'] },
      { id: 'bengali', keywords: ['bengali', 'bangla', 'kolkata', 'alpona', 'shonar'] },
      { id: 'kannada', keywords: ['kannada', 'mysore', 'karnataka', 'bengaluru', 'hoysala'] },
      { id: 'malayalam', keywords: ['malayalam', 'kerala', 'kasavu', 'monsoon'] },
      { id: 'marathi', keywords: ['marathi', 'maharashtra', 'paithani', 'warli', 'mumbai'] },
      { id: 'gujarati', keywords: ['gujarati', 'gujarat', 'bandhani', 'patola'] },
      { id: 'english', keywords: ['english', 'countryside', 'britain', 'meadow'] }
    ];

    if (clean.includes('theme') || clean.includes('design') || clean.includes('color') || clean.includes('style') || clean.includes('background')) {
      for (const t of themeMatches) {
        if (t.keywords.some(k => clean.includes(k))) {
          if (onThemeChange) {
            onThemeChange(t.id);
            const feedback = `Switched background theme to ${t.id.toUpperCase()}`;
            this.notifyRecognized(clean, feedback);
            return { handled: true, feedback, actionName: `theme_${t.id}` };
          }
        }
      }
    } else {
      // Even without saying "theme", if user specifically says "Telugu theme" or just "Switch to Telugu theme"
      for (const t of themeMatches) {
        if (clean.includes(`${t.id} theme`) || clean.includes(`theme ${t.id}`)) {
          if (onThemeChange) {
            onThemeChange(t.id);
            const feedback = `Switched theme to ${t.id.toUpperCase()}`;
            this.notifyRecognized(clean, feedback);
            return { handled: true, feedback, actionName: `theme_${t.id}` };
          }
        }
      }
    }

    // 2b. Direct Voice Language Switch (Assamese, Mizo, Hindi, English)
    const langMatches: { code: SupportedLanguage; label: string; keywords: string[] }[] = [
      { code: 'as', label: 'Assamese', keywords: ['assamese', 'axomiya', 'oxomiya', 'asamiya', 'assam language'] },
      { code: 'lus', label: 'Mizo', keywords: ['mizo', 'mizoram language', 'lushai', 'mizo tawng'] },
      { code: 'hi', label: 'Hindi', keywords: ['hindi', 'hindustani', 'hindi bhasha'] },
      { code: 'en', label: 'English', keywords: ['english', 'angrezi', 'english language'] }
    ];

    if (clean.includes('language') || clean.includes('bhasha') || clean.includes('speak in') || clean.includes('talk in') || clean.includes('switch to')) {
      for (const lm of langMatches) {
        if (lm.keywords.some(k => clean.includes(k))) {
          if (onLangChange) {
            onLangChange(lm.code);
            const feedback = `Switched language to ${lm.label}`;
            this.notifyRecognized(clean, feedback);
            return { handled: true, feedback, actionName: `lang_${lm.code}` };
          }
        }
      }
    }

    // 3. Check for Screen Option Handlers (e.g. "Option 1", "Option 2", or numbers / words)
    // Multilingual index maps:
    const option1Triggers = ['option 1', 'option one', 'first', 'number 1', 'one', '1', 'pehla', 'ek', 'modati', 'modatidi', 'okati', 'mudhal', 'ondru', 'ondu', 'prothom', 'red button'];
    const option2Triggers = ['option 2', 'option two', 'second', 'number 2', 'two', '2', 'dusra', 'do', 'rendava', 'rendu', 'irandu', 'eradhu', 'ditiyo', 'blue button'];
    const option3Triggers = ['option 3', 'option three', 'third', 'number 3', 'three', '3', 'teesra', 'teen', 'moodava', 'moodu', 'moondru', 'mooru', 'tritiyo', 'green button'];
    const option4Triggers = ['option 4', 'option four', 'fourth', 'number 4', 'four', '4', 'choutha', 'chaar', 'naalugava', 'naalugu', 'naangu', 'naalku', 'amber button', 'yellow button'];

    const checkTriggerMatch = (triggers: string[]) => {
      return triggers.some(t => {
        // match either whole word or exact clean phrase
        const regex = new RegExp(`\\b${t}\\b`, 'i');
        return regex.test(clean) || clean === t;
      });
    };

    let targetIndex: number | null = null;
    if (checkTriggerMatch(option1Triggers)) targetIndex = 1;
    else if (checkTriggerMatch(option2Triggers)) targetIndex = 2;
    else if (checkTriggerMatch(option3Triggers)) targetIndex = 3;
    else if (checkTriggerMatch(option4Triggers)) targetIndex = 4;

    if (targetIndex !== null) {
      const match = this.activeOptions.find(opt => opt.badgeIndex === targetIndex);
      if (match) {
        match.action();
        const feedback = `Selected Option ${targetIndex}: ${match.label}`;
        this.notifyRecognized(clean, feedback);
        return { handled: true, feedback, actionName: `option_${targetIndex}` };
      }
    }

    // Direct content matching against active option labels / keywords
    for (const opt of this.activeOptions) {
      const labelLower = opt.label.toLowerCase();
      if (clean.includes(labelLower) || opt.keywords.some(k => clean.includes(k.toLowerCase()))) {
        opt.action();
        const feedback = `Selected ${opt.label}`;
        this.notifyRecognized(clean, feedback);
        return { handled: true, feedback, actionName: 'option_match' };
      }
    }

    // 4. Global Navigation Commands
    // Home / Go Back
    if (['home', 'go back', 'back', 'main menu', 'ghar', 'illu', 'veedu', 'mane', 'bari', 'wapas'].some(w => clean.includes(w))) {
      const handler = this.activeGlobalHandlers.get('home');
      if (handler) {
        handler();
        this.notifyRecognized(clean, 'Going back to Home');
        return { handled: true, feedback: 'Going back to Home', actionName: 'home' };
      }
    }

    // Mind Games / Activities
    if (['activity', 'activities', 'games', 'game', 'play', 'mind game', 'start game', 'khel', 'aata', 'vilayatu'].some(w => clean.includes(w))) {
      const handler = this.activeGlobalHandlers.get('activities');
      if (handler) {
        handler();
        this.notifyRecognized(clean, 'Opening Activities');
        return { handled: true, feedback: 'Opening Activities', actionName: 'activities' };
      }
    }

    // Story Game
    if (['story', 'kahani', 'katha', 'cultural story', 'read story'].some(w => clean.includes(w))) {
      const handler = this.activeGlobalHandlers.get('play_story');
      if (handler) {
        handler();
        this.notifyRecognized(clean, 'Starting Story Recall');
        return { handled: true, feedback: 'Starting Story Recall', actionName: 'story' };
      }
    }

    // Routine Game
    if (['routine', 'daily routine', 'time', 'clock', 'habit'].some(w => clean.includes(w))) {
      const handler = this.activeGlobalHandlers.get('play_routine');
      if (handler) {
        handler();
        this.notifyRecognized(clean, 'Starting Routine Recall');
        return { handled: true, feedback: 'Starting Routine Recall', actionName: 'routine' };
      }
    }

    // Photos Game
    if (['photo', 'photos', 'family', 'album', 'who is this'].some(w => clean.includes(w))) {
      const handler = this.activeGlobalHandlers.get('play_photo');
      if (handler) {
        handler();
        this.notifyRecognized(clean, 'Starting Family Photo Recall');
        return { handled: true, feedback: 'Starting Photo Recall', actionName: 'photo' };
      }
    }

    // Object Game
    if (['object', 'objects', 'items', 'naming', 'what is this item'].some(w => clean.includes(w))) {
      const handler = this.activeGlobalHandlers.get('play_object');
      if (handler) {
        handler();
        this.notifyRecognized(clean, 'Starting Object Naming');
        return { handled: true, feedback: 'Starting Object Naming', actionName: 'object' };
      }
    }

    // Medicine / Reminders
    if (['medicine', 'dawai', 'reminders', 'pill', 'chai reminder', 'mandhu'].some(w => clean.includes(w))) {
      const handler = this.activeGlobalHandlers.get('reminders');
      if (handler) {
        handler();
        this.notifyRecognized(clean, 'Checking Independent Reminders');
        return { handled: true, feedback: 'Checking Reminders', actionName: 'reminders' };
      }
    }

    // Talk to SNEHA / Open Companion
    if (['talk', 'speak', 'sneha', 'companion', 'baat karo', 'matladu', 'pesu'].some(w => clean.includes(w))) {
      const handler = this.activeGlobalHandlers.get('talk_to_sneha');
      if (handler) {
        handler();
        this.notifyRecognized(clean, 'Opening Conversation with SNEHA');
        return { handled: true, feedback: 'Talking to SNEHA', actionName: 'talk' };
      }
    }

    // Open Theme Selector Modal
    if (['select theme', 'change theme', 'choose theme', 'regional theme', 'themes'].some(w => clean.includes(w))) {
      const handler = this.activeGlobalHandlers.get('open_theme_selector');
      if (handler) {
        handler();
        this.notifyRecognized(clean, 'Opening Regional Theme Gallery');
        return { handled: true, feedback: 'Opening Theme Gallery', actionName: 'theme_selector' };
      }
    }

    return { handled: false, feedback: `Heard: "${transcript}"` };
  }

  private notifyRecognized(command: string, feedback: string) {
    this.listeners.forEach(l => l.onCommandRecognized && l.onCommandRecognized(command, feedback));
  }
}

export const voiceCommandService = new VoiceCommandService();
