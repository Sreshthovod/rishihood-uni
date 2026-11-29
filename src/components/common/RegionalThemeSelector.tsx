import React from 'react';
import { useSneha } from '../../context/SnehaContext';
import { REGIONAL_THEMES } from '../../data/regionalThemes';
import { RegionalThemeId } from '../../types/regionalTheme';
import { voiceService } from '../../services/voiceService';
import { Palette, Check, Volume2, X, Sparkles, Mic, Image as ImageIcon } from 'lucide-react';
import { REGIONAL_WALLPAPERS } from '../../data/regionalWallpapers';

interface RegionalThemeSelectorProps {
  onClose: () => void;
}

export const RegionalThemeSelector: React.FC<RegionalThemeSelectorProps> = ({ onClose }) => {
  const { currentTheme, setRegionalTheme, profile } = useSneha();

  const themeList = Object.values(REGIONAL_THEMES);

  const handleSelectTheme = (themeId: RegionalThemeId) => {
    setRegionalTheme(themeId, true);
  };

  const handlePreviewThemeAudio = (e: React.MouseEvent, themeId: RegionalThemeId) => {
    e.stopPropagation();
    const t = REGIONAL_THEMES[themeId];
    voiceService.speak(
      `${t.name}, ${t.nativeName}. ${t.culturalMotif}. ${t.description}`,
      profile.primaryLanguage,
      profile.voiceSpeed
    );
  };

  return (
    <div className="sneha-modal-backdrop animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border-2 border-amber-200 relative">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center flex-shrink-0 shadow-xs">
              <Palette className="w-8 h-8" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-800 text-xs font-bold mb-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>North East & Regional Cultural Themes • উত্তৰ-পূৰ্বাঞ্চল আৰু ঐতিহ্য</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Choose Your Background Theme
              </h2>
              <p className="text-sm text-slate-600 mt-1 font-medium">
                Tap any cultural aesthetic to decorate your screen, or just say by voice: <span className="font-bold text-amber-900">"Assam theme"</span> or <span className="font-bold text-amber-900">"Manipur theme"</span>.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
            aria-label="Close"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Voice command hint banner */}
        <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50 to-amber-100 border border-amber-300 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-amber-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
            <Mic className="w-5 h-5 animate-pulse" />
          </div>
          <div className="text-xs sm:text-sm text-amber-950 font-medium">
            <span className="font-bold">Voice-Enabled:</span> Speak anytime in your own mother tongue: <span className="font-extrabold">"Assam theme"</span>, <span className="font-extrabold">"Manipur theme"</span>, or <span className="font-extrabold">"Meghalaya theme"</span>.
          </div>
        </div>

        {/* Theme Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {themeList.map((t) => {
            const isSelected = currentTheme === t.id;
            return (
              <div
                key={t.id}
                onClick={() => handleSelectTheme(t.id)}
                style={{
                  backgroundImage: t.patternSvg,
                  backgroundRepeat: 'repeat',
                  backgroundSize: '50px 50px'
                }}
                className={`p-5 rounded-2xl border-3 transition cursor-pointer relative overflow-hidden flex flex-col justify-between min-h-[140px] shadow-sm hover:shadow-md ${
                  isSelected
                    ? 'border-amber-600 bg-amber-50/70 ring-4 ring-amber-400/40'
                    : 'border-slate-200 hover:border-slate-400 bg-white/95'
                }`}
              >
                {/* Top row: Name & Audio preview */}
                <div className="flex items-start justify-between gap-2 relative z-10">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xl sm:text-2xl font-black text-slate-900">
                        {t.name}
                      </span>
                      {isSelected && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-xs font-black shadow-xs">
                          <Check className="w-3.5 h-3.5" />
                          <span>Active</span>
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-bold text-amber-800">
                      {t.nativeName} • {t.stateLabel}
                    </div>
                  </div>

                  {/* Audio Preview speaker button */}
                  <button
                    type="button"
                    onClick={(e) => handlePreviewThemeAudio(e, t.id)}
                    className="p-2.5 rounded-full bg-white/90 border border-slate-300 hover:bg-amber-100 text-amber-900 shadow-xs transition flex-shrink-0"
                    title="Hear description aloud"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>

                {/* Cultural motif & colors */}
                <div className="mt-3 relative z-10 space-y-2">
                  <div className="text-xs font-semibold text-slate-700 bg-white/90 px-3 py-1.5 rounded-xl border border-slate-200">
                    🏛️ <span className="font-bold">{t.culturalMotif}</span>: {t.description}
                  </div>

                  {/* Wallpaper photo */}
                  <figure className="overflow-hidden rounded-xl border border-amber-300 bg-amber-100/90">
                    <img
                      src={REGIONAL_WALLPAPERS[t.id].thumb}
                      alt={REGIONAL_WALLPAPERS[t.id].place}
                      loading="lazy"
                      className="block w-full aspect-[16/9] object-cover"
                    />
                    <figcaption className="flex items-center gap-1.5 text-xs font-bold text-slate-800 px-3 py-1">
                      <ImageIcon className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span className="truncate">Wallpaper: {REGIONAL_WALLPAPERS[t.id].place}</span>
                    </figcaption>
                  </figure>

                  <div className="flex items-center gap-2 mt-1">
                    <span className="w-5 h-5 rounded-full border border-white shadow-xs" style={{ backgroundColor: t.primaryColor }} />
                    <span className="w-5 h-5 rounded-full border border-white shadow-xs" style={{ backgroundColor: t.accentColor }} />
                    <span className="text-xs text-slate-500 font-medium">
                      Traditional Motifs & Palette
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom confirmation */}
        <div className="mt-6 pt-4 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="btn-elderly btn-primary text-base py-3 px-8 font-bold shadow-md"
          >
            Done • సేవ్ చేయండి
          </button>
        </div>
      </div>
    </div>
  );
};
