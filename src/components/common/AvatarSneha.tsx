import React from 'react';
import { Mic, Volume2, Sparkles, Heart } from 'lucide-react';

interface AvatarSnehaProps {
  isSpeaking?: boolean;
  isListening?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  showStatusText?: boolean;
}

export const AvatarSneha: React.FC<AvatarSnehaProps> = ({
  isSpeaking = false,
  isListening = false,
  size = 'md',
  onClick,
  showStatusText = true
}) => {
  const sizeClasses = {
    sm: 'w-16 h-16 text-xs',
    md: 'w-24 h-24 text-sm',
    lg: 'w-36 h-36 text-base'
  };

  const getAuraClass = () => {
    if (isListening) return 'avatar-listening';
    if (isSpeaking) return 'avatar-breathing ring-4 ring-amber-400';
    return 'avatar-breathing';
  };

  return (
    <div className="flex flex-col items-center justify-center gap-2">
      <div
        onClick={onClick}
        className={`relative rounded-full cursor-pointer flex items-center justify-center select-none transition-all duration-300 ${sizeClasses[size]} ${getAuraClass()}`}
        style={{
          background: 'linear-gradient(145deg, var(--primary-color) 0%, var(--primary-soft) 100%)',
          border: '3px solid #FFFFFF',
          boxShadow: '0 8px 24px rgba(27, 73, 101, 0.25)'
        }}
        title="Tap to speak with SNEHA"
      >
        {/* Decorative inner aura */}
        <div className="absolute inset-1 rounded-full border border-white/25 pointer-events-none" />

        {/* Dynamic Center Face / Icon */}
        <div className="relative z-10 flex flex-col items-center justify-center text-white text-center">
          {isListening ? (
            <Mic className="w-8 h-8 animate-bounce text-amber-300" />
          ) : isSpeaking ? (
            <Volume2 className="w-8 h-8 animate-pulse text-amber-200" />
          ) : (
            <div className="flex flex-col items-center">
              <Heart className="w-7 h-7 text-rose-300 fill-rose-300/40 mb-0.5" />
              <span className="font-bold tracking-wider text-xs uppercase opacity-90">SNEHA</span>
            </div>
          )}
        </div>

        {/* Ambient sparkle on calm state */}
        {!isListening && !isSpeaking && (
          <div className="absolute top-1 right-2 text-amber-200">
            <Sparkles className="w-4 h-4 animate-pulse" />
          </div>
        )}
      </div>

      {showStatusText && (
        <div className="text-center font-medium">
          {isListening ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-100 text-amber-900 rounded-full text-sm font-semibold">
              <span className="w-2 h-2 rounded-full bg-amber-600 animate-ping" />
              Listening to you...
            </span>
          ) : isSpeaking ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-teal-100 text-teal-900 rounded-full text-sm font-semibold">
              <span className="w-2 h-2 rounded-full bg-teal-600 animate-pulse" />
              SNEHA is speaking
            </span>
          ) : (
            <span className="text-xs text-slate-500 font-semibold tracking-wide uppercase">
              Affectionate Companion
            </span>
          )}
        </div>
      )}
    </div>
  );
};
