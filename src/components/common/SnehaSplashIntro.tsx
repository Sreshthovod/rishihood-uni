import React, { useEffect, useState } from 'react';
import { Heart, Sparkles, Brain, ArrowRight, Volume2 } from 'lucide-react';
import { voiceService } from '../../services/voiceService';

interface SnehaSplashIntroProps {
  onComplete: () => void;
}

export const SnehaSplashIntro: React.FC<SnehaSplashIntroProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    // Play warm comfort chime on start
    try {
      voiceService.initAudioContext();
      voiceService.playComfortChime('success');
    } catch {
      // Audio context might require initial interaction
    }

    // Progress counter
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setFadeOut(true);
          setTimeout(onComplete, 500);
          return 100;
        }
        return prev + 2.5;
      });
    }, 60);

    return () => clearInterval(interval);
  }, [onComplete]);

  const handleSkip = () => {
    setFadeOut(true);
    setTimeout(onComplete, 300);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#0A0F1D] text-white transition-opacity duration-500 ${
        fadeOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Background Animated Glowing Ambient Blobs */}
      <div className="absolute w-96 h-96 bg-amber-500/20 rounded-full blur-3xl animate-pulse pointer-events-none -top-10 -left-10" />
      <div className="absolute w-96 h-96 bg-rose-500/20 rounded-full blur-3xl animate-pulse pointer-events-none -bottom-10 -right-10 delay-1000" />
      <div className="absolute w-80 h-80 bg-teal-500/15 rounded-full blur-3xl pointer-events-none" />

      {/* Central Brand Animation */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-lg animate-in zoom-in-95 duration-700">
        
        {/* Pulsing Neural & Heart Logo Badge */}
        <div className="relative mb-8">
          {/* Multiple pulsating ripple rings */}
          <div className="absolute -inset-4 rounded-full bg-gradient-to-r from-amber-400 via-rose-500 to-teal-400 opacity-40 blur-lg animate-ping" />
          <div className="absolute -inset-2 rounded-full bg-amber-500/30 blur-md animate-pulse" />
          
          <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-gradient-to-tr from-amber-600 via-rose-600 to-teal-600 p-1 shadow-2xl flex items-center justify-center">
            <div className="w-full h-full bg-slate-900 rounded-[22px] flex items-center justify-center relative overflow-hidden">
              <Brain className="w-14 h-14 text-amber-400 animate-pulse" />
              <Heart className="w-6 h-6 text-rose-400 fill-rose-400 absolute bottom-3 right-3 animate-bounce" />
            </div>
          </div>
        </div>

        {/* Title */}
        <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-white/10 border border-amber-400/40 text-amber-300 text-xs font-bold uppercase tracking-widest mb-3 backdrop-blur-md">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Cognitive Care & Memory Companion</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-black tracking-tight bg-gradient-to-r from-amber-200 via-rose-200 to-teal-200 bg-clip-text text-transparent mb-2">
          SNEHA
        </h1>

        <p className="text-xs sm:text-sm text-slate-300 font-medium tracking-wide mb-3 max-w-md">
          Specialized Neural Engagement & Healthcare Assistant
        </p>

        {/* Multilingual North Eastern & Indian Greeting Banner */}
        <div className="text-xs font-semibold text-amber-300/90 py-1 px-4 rounded-xl bg-white/5 border border-white/10 mb-6">
          নমস্কাৰ • Khublei • Chibai • नमस्ते • வணக்கம் • నమస్కారం
        </div>

        {/* Loading Progress Bar */}
        <div className="w-64 sm:w-80 bg-slate-800 rounded-full h-2 overflow-hidden border border-slate-700 shadow-inner mb-4">
          <div
            className="bg-gradient-to-r from-amber-400 via-rose-500 to-teal-400 h-full rounded-full transition-all duration-100 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

        <p className="text-xs text-slate-400 font-medium mb-6">
          Preparing personalized voice experience & memory bank... ({Math.min(100, Math.round(progress))}%)
        </p>

        {/* Skip button for instant entry */}
        <button
          onClick={handleSkip}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-slate-200 text-xs font-bold transition active:scale-95 shadow-md"
        >
          <span>Continue to Caretaker Setup</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Footer credits */}
      <div className="absolute bottom-6 text-center text-[11px] text-slate-500">
        AI Cognitive Health • Voice-First • Culturally Personalized
      </div>
    </div>
  );
};
