import React, { useState, useEffect } from 'react';
import { useSneha } from '../../context/SnehaContext';
import { AvatarSneha } from '../common/AvatarSneha';
import { voiceService } from '../../services/voiceService';
import { nerService } from '../../services/nerService';
import { COMPANION_LANGUAGE_PACKS } from '../../data/regionalTranslations';
import { 
  Mic, 
  MicOff, 
  Send, 
  Volume2, 
  X, 
  Sparkles, 
  Brain, 
  CheckCircle2, 
  AlertCircle,
  MessageSquare,
  Play
} from 'lucide-react';

interface TwoWayVoiceCompanionProps {
  onClose: () => void;
}

export const TwoWayVoiceCompanion: React.FC<TwoWayVoiceCompanionProps> = ({ onClose }) => {
  const { localePreferences,
    profile,
    conversation,
    sendPatientSpeech,
    isSpeaking,
    isListening,
    setIsListening,
    stopVoiceCompanion
  } = useSneha();

  const [inputText, setInputText] = useState('');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [detectedEntitiesNotice, setDetectedEntitiesNotice] = useState<string[]>([]);
  const [hasStartedGreeting, setHasStartedGreeting] = useState(false);

  // Dynamic localized conversational starter prompts for elderly ease
  const langPack = COMPANION_LANGUAGE_PACKS[profile.primaryLanguage] || COMPANION_LANGUAGE_PACKS.en;
  const starterPrompts = langPack.starterPrompts;

  // Auto-speak initial greeting once on open (with user gesture)
  useEffect(() => {
    if (!hasStartedGreeting && conversation.length > 0) {
      setHasStartedGreeting(true);
      const lastSnehaMsg = [...conversation].reverse().find(m => m.sender === 'sneha');
      if (lastSnehaMsg) {
        voiceService.speak(lastSnehaMsg.text, profile.primaryLanguage, profile.voiceSpeed);
      }
    }
  }, []);

  const handleStartListening = () => {
    setLiveTranscript('');
    setErrorMessage(null);
    voiceService.initAudioContext();
    setIsListening(true);

    const started = voiceService.startListening(
      localePreferences.speechRecognitionLanguage,
      (transcript, isFinal) => {
        setLiveTranscript(transcript);
        if (isFinal) {
          setIsListening(false);
          handleProcessUtterance(transcript);
        }
      },
      (err) => {
        setErrorMessage(err);
        setIsListening(false);
      },
      () => {
        setIsListening(false);
      }
    );

    if (!started) {
      setIsListening(false);
    }
  };

  const handleStopListening = () => {
    voiceService.stopListening();
    setIsListening(false);
    if (liveTranscript.trim()) {
      handleProcessUtterance(liveTranscript);
    }
  };

  const handleProcessUtterance = (text: string) => {
    if (!text.trim()) return;

    // Run NER for entities preview
    const entities = nerService.extractEntities(text);
    if (entities.length > 0) {
      setDetectedEntitiesNotice(entities.map(e => e.normalizedValue));
      setTimeout(() => setDetectedEntitiesNotice([]), 5000);
    }

    sendPatientSpeech(text);
    setLiveTranscript('');
    setInputText('');
    setErrorMessage(null);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputText.trim()) {
      handleProcessUtterance(inputText);
    }
  };

  const handleSpeakMessage = (text: string) => {
    voiceService.speak(text, profile.primaryLanguage, profile.voiceSpeed);
  };

  return (
    <div className="sneha-modal-backdrop">
      <div className="bg-white rounded-3xl max-w-2xl w-full h-[90vh] max-h-[800px] shadow-2xl flex flex-col overflow-hidden border border-slate-300 animate-in fade-in zoom-in duration-200">
        
        {/* Header Bar */}
        <div className="on-theme px-6 py-4 bg-gradient-to-r from-[var(--primary-color)] to-[var(--primary-soft)] text-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">Two-Way Voice with SNEHA</h2>
              <p className="text-xs text-teal-100 font-medium">
                Speaking with you in your heart language • Listening patiently
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              stopVoiceCompanion();
              onClose();
            }}
            className="p-2 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition"
            title="Close voice dialog"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Companion Avatar Stage */}
        <div className="py-5 px-4 bg-gradient-to-b from-[var(--primary-light)] to-white flex flex-col items-center justify-center border-b border-slate-200 flex-shrink-0">
          <AvatarSneha
            size="lg"
            isListening={isListening}
            isSpeaking={isSpeaking}
            onClick={isListening ? handleStopListening : handleStartListening}
          />

          <div className="mt-3 text-center w-full max-w-lg">
            {isListening ? (
              <div className="space-y-1">
                <p className="text-xl font-black text-amber-900 animate-pulse">
                  🎙️ Listening to your voice...
                </p>
                <p className="text-sm text-amber-800">
                  Speak naturally at your own comfortable pace
                </p>
              </div>
            ) : isSpeaking ? (
              <div className="space-y-1">
                <p className="text-xl font-black text-teal-900 flex items-center gap-2 justify-center">
                  <Volume2 className="w-6 h-6 text-teal-700 animate-bounce" />
                  SNEHA is speaking to you
                </p>
                <p className="text-sm text-teal-800">
                  Listen to her soothing response
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <button
                  onClick={handleStartListening}
                  className="btn-elderly btn-voice py-3 px-6 text-lg font-bold shadow-lg flex items-center gap-3"
                >
                  <Mic className="w-6 h-6 text-amber-300" />
                  <span>Tap Here to Speak with SNEHA</span>
                </button>
                <p className="text-xs text-slate-500 font-semibold">
                  Or tap any quick conversation topic below
                </p>
              </div>
            )}

            {/* Live interim transcript */}
            {liveTranscript && (
              <div className="mt-3 p-3 bg-amber-50 border border-amber-300 rounded-2xl text-amber-950 font-bold text-lg max-w-md mx-auto shadow-xs">
                "{liveTranscript}"
              </div>
            )}

            {/* Error Message notification */}
            {errorMessage && (
              <div className="mt-2 p-3 bg-rose-50 border border-rose-300 rounded-xl text-rose-900 text-xs font-semibold flex items-center justify-center gap-2 max-w-md mx-auto">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Offline NER entity discovery alert */}
            {detectedEntitiesNotice.length > 0 && (
              <div className="mt-2 flex items-center justify-center gap-1.5 text-xs text-emerald-800 bg-emerald-50 py-1 px-3 rounded-full border border-emerald-200 font-medium animate-in fade-in">
                <Brain className="w-3.5 h-3.5 text-emerald-600" />
                <span>Memory Bank Updated: <strong>{detectedEntitiesNotice.join(', ')}</strong></span>
              </div>
            )}
          </div>
        </div>

        {/* Conversation Stream */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-[#FAF8F5]">
          {conversation.map((msg, index) => {
            const isSneha = msg.sender === 'sneha';
            return (
              <div
                key={index}
                className={`flex gap-3 ${isSneha ? 'justify-start' : 'justify-end'}`}
              >
                {isSneha && (
                  <div className="w-10 h-10 rounded-full bg-[var(--primary-color)] text-white flex-shrink-0 flex items-center justify-center text-xs font-bold shadow-xs">
                    SN
                  </div>
                )}
                <div
                  className={`max-w-[85%] rounded-3xl p-4 text-base sm:text-lg leading-relaxed shadow-xs ${
                    isSneha
                      ? 'bg-white text-slate-900 border border-slate-300 rounded-tl-sm'
                      : 'bg-[var(--primary-color)] text-white rounded-tr-sm'
                  }`}
                >
                  <p>{msg.text}</p>
                  
                  <div className="flex items-center justify-between gap-2 mt-2 pt-1 border-t border-slate-100">
                    {/* Speak aloud button for accessibility */}
                    <button
                      onClick={() => handleSpeakMessage(msg.text)}
                      className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg transition ${
                        isSneha
                          ? 'text-[var(--primary-color)] bg-teal-50 hover:bg-teal-100'
                          : 'text-teal-100 bg-white/10 hover:bg-white/20'
                      }`}
                      title="Listen to this message aloud"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Hear Aloud</span>
                    </button>

                    <span className={`text-[11px] font-medium ${isSneha ? 'text-slate-400' : 'text-teal-200'}`}>
                      {msg.time}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Quick Suggestion Chips (Guaranteed conversational input even without mic) */}
        <div className="px-4 py-3 bg-slate-100 border-t border-slate-200 flex gap-2 overflow-x-auto no-scrollbar flex-shrink-0">
          {starterPrompts.map((prompt, i) => (
            <button
              key={i}
              onClick={() => handleProcessUtterance(prompt)}
              className="text-xs sm:text-sm font-bold px-3.5 py-2 bg-white border-2 border-slate-300 hover:border-[var(--primary-color)] hover:text-[var(--primary-color)] rounded-full whitespace-nowrap transition shadow-xs flex items-center gap-1.5"
            >
              <span>💭</span>
              <span>{prompt}</span>
            </button>
          ))}
        </div>

        {/* Bottom Input Controls */}
        <div className="p-4 bg-white border-t border-slate-200 flex-shrink-0">
          <form onSubmit={handleFormSubmit} className="flex items-center gap-2 sm:gap-3">
            {/* Primary Large Microphone Button */}
            <button
              type="button"
              onClick={isListening ? handleStopListening : handleStartListening}
              className={`p-4 rounded-2xl flex items-center justify-center transition shadow-md ${
                isListening
                  ? 'bg-rose-600 hover:bg-rose-700 text-white animate-pulse'
                  : 'bg-[#C05621] hover:bg-[#9C4215] text-white'
              }`}
              title={isListening ? 'Stop listening' : 'Start microphone'}
            >
              {isListening ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
            </button>

            {/* Accessible Text Input as Fallback */}
            <input
              type="text"
              placeholder="Or type here to converse with SNEHA..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="flex-1 py-3 px-4 bg-slate-100 border-2 border-slate-300 rounded-2xl text-base sm:text-lg focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]"
            />

            <button
              type="submit"
              disabled={!inputText.trim()}
              className="p-3.5 bg-[var(--primary-color)] hover:bg-[var(--primary-hover)] disabled:opacity-40 text-white rounded-2xl transition shadow-sm"
              title="Send message"
            >
              <Send className="w-6 h-6" />
            </button>
          </form>
        </div>

      </div>
    </div>
  );
};
