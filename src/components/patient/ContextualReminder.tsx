import React, { useState } from 'react';
import { useSneha } from '../../context/SnehaContext';
import { TRANSLATIONS } from '../../data/regionalTranslations';
import { 
  Pill, 
  Droplets, 
  HeartHandshake, 
  CheckCircle2, 
  Clock, 
  Sparkles, 
  ShieldAlert, 
  HelpCircle,
  Activity
} from 'lucide-react';

export const ContextualReminder: React.FC = () => {
  const { 
    independentReminders, 
    toggleReminderStatus, 
    contextualInteractions, 
    answerContextualInteraction,
    profile 
  } = useSneha();

  const t = TRANSLATIONS[profile.primaryLanguage] || TRANSLATIONS.en;
  const [activeContextPrompt, setActiveContextPrompt] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      {/* SECTION 1: Real-Life Contextual Cognitive Interactions (Innovation #2) */}
      <div className="card-elderly border-2 border-amber-200/80 bg-gradient-to-br from-[#FFFDF8] to-[#FFF9EE]">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xl sm:text-2xl font-bold text-amber-950">
                {t.contextualTitle}
              </h3>
              <span className="text-xs font-bold px-2.5 py-0.5 bg-amber-200 text-amber-900 rounded-full">
                {t.innovationBadge}
              </span>
            </div>
            <p className="text-sm text-amber-800 font-medium">
              {t.contextualSubtitle}
            </p>
          </div>
        </div>

        {/* List of contextual prompts */}
        <div className="space-y-4 mt-4">
          {contextualInteractions.map((ci) => (
            <div
              key={ci.id}
              className={`p-5 rounded-2xl border-2 transition ${
                ci.hasInteracted
                  ? 'bg-white/80 border-emerald-300 shadow-2xs'
                  : 'bg-white border-amber-300 shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 bg-amber-100 text-amber-900 rounded-full">
                  <Clock className="w-3.5 h-3.5" />
                  {ci.timeContext} • {ci.triggerEvent}
                </span>

                {ci.hasInteracted && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {t.recalledBadge}
                  </span>
                )}
              </div>

              <h4 className="text-lg sm:text-xl font-bold text-slate-900 mb-3">
                {ci.promptQuestion}
              </h4>

              {/* Options */}
              {!ci.hasInteracted ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
                  {ci.options.map((opt, i) => (
                    <button
                      key={i}
                      onClick={() => answerContextualInteraction(ci.id, opt)}
                      className="p-3 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-950 font-bold text-base rounded-xl text-left transition"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-sm font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>
                    {t.yourAnswer} <strong>{ci.patientAnswer}</strong> {t.verifiedMemory}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* SECTION 2: Independent Care & Medication Reminders */}
      <div className="card-elderly border border-slate-200 bg-white">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-[var(--primary-color)] flex items-center justify-center">
              <Pill className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl sm:text-2xl font-bold text-slate-900">
                {t.medicationsTitle}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 font-medium">
                {t.medicationsSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-lg">
            <ShieldAlert className="w-4 h-4 text-emerald-600" />
            <span>{t.strictIndependence}</span>
          </div>
        </div>

        {/* Medication List */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {independentReminders.map((rem) => {
            const isTaken = rem.isTaken;
            return (
              <div
                key={rem.id}
                onClick={() => toggleReminderStatus(rem.id)}
                className={`p-4 rounded-2xl border-2 cursor-pointer select-none transition flex items-start justify-between gap-3 ${
                  isTaken
                    ? 'bg-slate-50 border-slate-200 opacity-75'
                    : 'bg-emerald-50/50 border-emerald-300 hover:border-emerald-500 shadow-xs'
                }`}
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-md bg-[var(--primary-color)] text-white">
                      {rem.scheduledTime}
                    </span>
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      {rem.category}
                    </span>
                  </div>

                  <h4 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                    {rem.title}
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1">
                    {rem.details}
                  </p>

                  {isTaken && rem.takenAt && (
                    <span className="inline-block mt-2 text-xs font-bold text-emerald-800">
                      {t.takenAtTime} {rem.takenAt}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold transition flex-shrink-0 ${
                    isTaken
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-white border-2 border-emerald-400 text-emerald-700 hover:bg-emerald-50'
                  }`}
                  title={isTaken ? t.markNotTaken : t.markTaken}
                >
                  <CheckCircle2 className="w-6 h-6" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
