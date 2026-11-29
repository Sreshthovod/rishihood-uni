import React, { useState } from 'react';
import { Coffee, SkipForward, HandHelping } from 'lucide-react';
import { ActivitySessionRecorder } from '../../domain/sessionRecorder';
import { voiceService } from '../../services/voiceService';

interface ActivityControlsProps {
  recorder: ActivitySessionRecorder;
  /** Moves to the next question (the activity decides what "next" means). */
  onSkip: () => void;
}

/**
 * Patient-friendly controls shared by every game: skip, caregiver help and a break.
 * None of these count as a wrong answer, and break time is not counted as response time.
 * Remount with a `key` per question so the "helping" state resets.
 */
export const ActivityControls: React.FC<ActivityControlsProps> = ({ recorder, onSkip }) => {
  const [helping, setHelping] = useState(false);
  const [onBreak, setOnBreak] = useState(false);

  const startBreak = () => {
    voiceService.stopSpeaking();
    voiceService.stopListening();
    recorder.pause();
    setOnBreak(true);
  };

  const endBreak = () => {
    recorder.resume();
    setOnBreak(false);
  };

  if (onBreak) {
    return (
      <div role="dialog" aria-label="Taking a break" className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl p-8 max-w-sm w-full text-center space-y-4 shadow-2xl">
          <Coffee className="w-10 h-10 mx-auto text-amber-600" />
          <p className="text-xl font-black text-slate-900">Take your time.</p>
          <p className="text-sm text-slate-600">We will continue whenever you are ready.</p>
          <button onClick={endBreak} className="w-full px-6 py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-lg font-black cursor-pointer">
            Continue
          </button>
        </div>
      </div>
    );
  }

  const button = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer';

  return (
    <div className="flex flex-wrap justify-center gap-2">
      <button type="button" onClick={() => { voiceService.stopSpeaking(); onSkip(); }} className={`${button} bg-white border-slate-300 text-slate-700 hover:bg-slate-100`}>
        <SkipForward className="w-4 h-4" />
        <span>Skip this one</span>
      </button>
      <button
        type="button"
        aria-pressed={helping}
        onClick={() => { recorder.markCaregiverAssisted(); setHelping(true); }}
        disabled={helping}
        className={`${button} ${helping ? 'bg-indigo-100 border-indigo-300 text-indigo-900' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'}`}
      >
        <HandHelping className="w-4 h-4" />
        <span>{helping ? 'Caregiver is helping' : 'Caregiver helping?'}</span>
      </button>
      <button type="button" onClick={startBreak} className={`${button} bg-white border-slate-300 text-slate-700 hover:bg-slate-100`}>
        <Coffee className="w-4 h-4" />
        <span>Take a break</span>
      </button>
    </div>
  );
};
