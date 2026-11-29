import React, { useState, useEffect } from 'react';
import { useSneha } from '../../context/SnehaContext';
import { voiceService } from '../../services/voiceService';
import { voiceCommandService } from '../../services/voiceCommandService';
import { REGIONAL_THEMES } from '../../data/regionalThemes';
import { 
  Mic, 
  MicOff, 
  Volume2, 
  HelpCircle, 
  Palette, 
  CheckCircle2, 
  Sparkles, 
  X,
  VolumeX,
  ArrowRight
} from 'lucide-react';

export const GlobalVoiceController: React.FC = () => {
  const { localePreferences,
    profile,
    currentTheme,
    setRegionalTheme,
    setShowThemeSelector,
    readCurrentScreenAloud,
    isSpeaking,
    isListening,
    setIsListening
  } = useSneha();

  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [lastActionFeedback, setLastActionFeedback] = useState<string | null>(null);
  const [showVoiceHelp, setShowVoiceHelp] = useState(false);
  const [feedbackTimeout, setFeedbackTimeout] = useState<any>(null);

  const themeConfig = REGIONAL_THEMES[currentTheme];

  // Subscribe to voiceCommandService notifications
  useEffect(() => {
    const unsubscribe = voiceCommandService.addListener({
      onCommandRecognized: (command, feedback) => {
        setLastActionFeedback(feedback);
        if (feedbackTimeout) clearTimeout(feedbackTimeout);
        const timeout = setTimeout(() => {
          setLastActionFeedback(null);
        }, 4000);
        setFeedbackTimeout(timeout);
      }
    });

    return () => {
      unsubscribe();
      if (feedbackTimeout) clearTimeout(feedbackTimeout);
    };
  }, [feedbackTimeout]);

  const handleToggleListening = () => {
    if (isListening) {
      voiceService.stopListening();
      setIsListening(false);
      voiceCommandService.notifyListeningState(false);
    } else {
      setLiveTranscript('');
      setLastActionFeedback(null);
      voiceService.initAudioContext();
      setIsListening(true);
      voiceCommandService.notifyListeningState(true);

      const started = voiceService.startListening(
        localePreferences.speechRecognitionLanguage,
        (transcript, isFinal) => {
          setLiveTranscript(transcript);
          if (isFinal) {
            setIsListening(false);
            voiceCommandService.notifyListeningState(false);
            processUtterance(transcript);
          }
        },
        (err) => {
          console.warn('[GlobalVoice] Recognition err:', err);
          setIsListening(false);
          voiceCommandService.notifyListeningState(false);
        },
        () => {
          setIsListening(false);
          voiceCommandService.notifyListeningState(false);
        }
      );

      if (!started) {
        setIsListening(false);
        voiceCommandService.notifyListeningState(false);
      }
    }
  };

  const processUtterance = (text: string) => {
    const result = voiceCommandService.processTranscript(
      text,
      (themeId) => setRegionalTheme(themeId, true),
      () => {}
    );

    if (result.handled) {
      voiceService.playComfortChime('success');
      setLastActionFeedback(result.feedback);
    } else {
      setLastActionFeedback(`Heard: "${text}"`);
    }

    if (feedbackTimeout) clearTimeout(feedbackTimeout);
    const timeout = setTimeout(() => {
      setLastActionFeedback(null);
      setLiveTranscript('');
    }, 4500);
    setFeedbackTimeout(timeout);
  };

  const handleReadAloud = () => {
    voiceService.initAudioContext();
    readCurrentScreenAloud();
  };

  return (
    <>
      {/* Floating Bottom Voice Command Dock */}
      <div className="fixed bottom-0 left-0 right-0 z-40 px-3 pb-3 pt-2 bg-gradient-to-t from-slate-950/80 via-slate-900/60 to-transparent pointer-events-none">
        <div className="max-w-3xl mx-auto pointer-events-auto">
          
          {/* Action Feedback / Recognition Pill */}
          {(isListening || liveTranscript || lastActionFeedback) && (
            <div className="mb-2.5 flex justify-center animate-in slide-in-from-bottom-2 fade-in duration-200">
              <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-slate-900 text-white border-2 border-amber-400 shadow-2xl text-sm sm:text-base font-bold">
                {isListening && (
                  <div className="flex items-center gap-1.5 text-amber-300">
                    <div className="w-2.5 h-6 bg-amber-400 rounded-full wave-bar-1" />
                    <div className="w-2.5 h-7 bg-amber-400 rounded-full wave-bar-2" />
                    <div className="w-2.5 h-5 bg-amber-400 rounded-full wave-bar-3" />
                    <div className="w-2.5 h-8 bg-amber-400 rounded-full wave-bar-4" />
                    <span>Listening... speak naturally (e.g., "Option 1" or "Telugu theme")</span>
                  </div>
                )}
                {!isListening && liveTranscript && (
                  <div className="text-amber-200">
                    🎙️ "{liveTranscript}"
                  </div>
                )}
                {!isListening && lastActionFeedback && (
                  <div className="flex items-center gap-1.5 text-emerald-300">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                    <span>{lastActionFeedback}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Controller Card */}
          <div className="bg-white/95 backdrop-blur-md rounded-3xl p-3 sm:px-5 shadow-2xl border-2 border-amber-400/80 flex items-center justify-between gap-2 sm:gap-4">
            
            {/* Left: Speaker Read Aloud Button */}
            <button
              onClick={handleReadAloud}
              className="flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 transition shadow-xs flex-shrink-0"
              title="Read this screen aloud"
            >
              <Volume2 className="w-6 h-6 text-amber-700 animate-pulse" />
              <div className="text-left hidden sm:block">
                <div className="text-xs font-black uppercase tracking-wider text-amber-800">
                  Read Aloud
                </div>
                <div className="text-xs font-semibold text-slate-600">
                  చదవండి / बोलिए
                </div>
              </div>
            </button>

            {/* Center: BIG Pulsing Mic Button (The Primary Action for Illiterate Seniors) */}
            <div className="flex flex-col items-center">
              <button
                onClick={handleToggleListening}
                className={`relative flex items-center justify-center w-16 h-16 sm:w-18 sm:h-18 rounded-full shadow-2xl transition transform active:scale-95 ${
                  isListening
                    ? 'bg-gradient-to-tr from-red-600 to-amber-500 text-white ring-4 ring-red-400/80'
                    : 'bg-gradient-to-tr from-amber-600 via-orange-600 to-amber-500 text-white hover:brightness-105'
                }`}
                aria-label="Toggle Voice Command"
              >
                {isListening && (
                  <span className="absolute inset-0 rounded-full border-4 border-amber-300 radar-ring pointer-events-none" />
                )}
                {isListening ? (
                  <MicOff className="w-8 h-8 animate-bounce" />
                ) : (
                  <Mic className="w-8 h-8" />
                )}
              </button>
              <span className="text-[11px] sm:text-xs font-extrabold text-slate-800 mt-1 uppercase tracking-tight">
                {isListening ? 'Listening...' : 'Tap to Speak'}
              </span>
            </div>

            {/* Right: Regional Theme & Voice Help Triggers */}
            <div className="flex items-center gap-2">
              {/* Regional Theme Button */}
              <button
                onClick={() => setShowThemeSelector(true)}
                className="flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-100 to-orange-100 hover:from-amber-200 hover:to-orange-200 text-amber-950 border border-amber-300 transition shadow-xs"
                title="Change Regional Background Theme"
              >
                <Palette className="w-5 h-5 text-amber-800" />
                <div className="text-left hidden md:block">
                  <div className="text-xs font-black tracking-tight text-amber-950 truncate max-w-[100px]">
                    {themeConfig.name}
                  </div>
                  <div className="text-[10px] text-amber-800 font-semibold">
                    Theme
                  </div>
                </div>
              </button>

              {/* Spoken Help Trigger */}
              <button
                onClick={() => setShowVoiceHelp(true)}
                className="p-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                title="Voice commands help"
              >
                <HelpCircle className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Voice Commands Guide Modal */}
      {showVoiceHelp && (
        <div className="sneha-modal-backdrop animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border-2 border-amber-300 relative">
            <div className="flex items-start justify-between pb-3 border-b border-slate-200 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center font-bold">
                  <Mic className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900">
                    Voice Commands Guide
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    You can speak naturally in your mother tongue
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowVoiceHelp(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm text-slate-700">
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
                <div className="font-extrabold text-amber-950 mb-1">
                  1️⃣ Answer In Games
                </div>
                <div className="text-xs text-amber-900">
                  Say: <span className="font-bold">"Option 1"</span>, <span className="font-bold">"Option 2"</span>, <span className="font-bold">"First"</span>, <span className="font-bold">"Second"</span>, or say the answer word directly!
                </div>
              </div>

              <div className="p-3 bg-blue-50 rounded-xl border border-blue-200">
                <div className="font-extrabold text-blue-950 mb-1">
                  2️⃣ Navigation
                </div>
                <div className="text-xs text-blue-900">
                  Say: <span className="font-bold">"Start Game"</span>, <span className="font-bold">"Story Game"</span>, <span className="font-bold">"Daily Routine"</span>, <span className="font-bold">"Home"</span>, or <span className="font-bold">"Go Back"</span>.
                </div>
              </div>

              <div className="p-3 bg-rose-50 rounded-xl border border-rose-200">
                <div className="font-extrabold text-rose-950 mb-1">
                  3️⃣ Change Regional Theme
                </div>
                <div className="text-xs text-rose-900">
                  Say: <span className="font-bold">"Telugu theme"</span>, <span className="font-bold">"Tamil theme"</span>, <span className="font-bold">"Hindi theme"</span>, <span className="font-bold">"Bengali theme"</span>.
                </div>
              </div>

              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                <div className="font-extrabold text-emerald-950 mb-1">
                  4️⃣ Repeat Question
                </div>
                <div className="text-xs text-emerald-900">
                  Say: <span className="font-bold">"Repeat"</span> or <span className="font-bold">"Read again"</span> (మళ్లీ చెప్పు / दोबारा बोलो).
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                setShowVoiceHelp(false);
                handleToggleListening();
              }}
              className="mt-5 btn-elderly btn-primary w-full text-base py-3 font-bold"
            >
              🎙️ Try Speaking Now
            </button>
          </div>
        </div>
      )}
    </>
  );
};
