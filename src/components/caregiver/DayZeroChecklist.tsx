import React, { useEffect, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { useSneha } from '../../context/SnehaContext';
import { usableForActivities } from '../../domain/memoryBank';
import { DashboardSection } from './CaregiverDashboard';

/**
 * Day-0 onboarding: what the caregiver has set up so far, with a link to each place.
 * Only information SNEHA actually uses is asked for.
 */
export const DayZeroChecklist: React.FC<{ onOpen: (section?: DashboardSection) => void }> = ({ onOpen }) => {
  const { profile, updateProfile, memoryBank, contentExclusions, independentReminders } = useSneha();
  const [pronunciation, setPronunciation] = useState(profile.pronunciationNote ?? '');
  const [avoid, setAvoid] = useState((profile.topicsToAvoid ?? []).join(', '));
  const [careNotes, setCareNotes] = useState(profile.careNotes ?? '');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setPronunciation(profile.pronunciationNote ?? '');
    setAvoid((profile.topicsToAvoid ?? []).join(', '));
    setCareNotes(profile.careNotes ?? '');
  }, [profile.id]);

  const confirmedMemories = usableForActivities(memoryBank, profile.id).length;
  const photos = (profile.familyMembers ?? []).filter(f => f.photoMediaId || f.photoUrl).length;
  const avoidCount = (profile.topicsToAvoid ?? []).length + contentExclusions.filter(e => e.active && e.patient_id === profile.id).length;

  const steps: { label: string; done: boolean; detail: string; section?: DashboardSection }[] = [
    { label: 'Name and how to address them', done: Boolean(profile.name && profile.honorific), detail: profile.honorific ? `Addressed as "${profile.honorific}"` : 'Add an affectionate name below' },
    { label: 'Family and important people', done: (profile.familyMembers ?? []).length > 0, detail: `${(profile.familyMembers ?? []).length} people, ${photos} with photos`, section: 'family_members' },
    { label: 'Memory Bank', done: confirmedMemories > 0, detail: `${confirmedMemories} confirmed memories (activities use only these)`, section: 'memory_bank' },
    { label: 'Daily routine', done: (profile.routine ?? []).length >= 2, detail: `${(profile.routine ?? []).length} routine steps`, section: 'routine_schedule' },
    { label: 'Medication and care reminders', done: independentReminders.length > 0, detail: `${independentReminders.length} reminders`, section: 'medication_safety' },
    { label: 'Things to avoid', done: avoidCount > 0, detail: avoidCount ? `${avoidCount} topics or items` : 'Optional, but helps prevent distress' }
  ];
  const done = steps.filter(s => s.done).length;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      pronunciationNote: pronunciation.trim().slice(0, 200) || undefined,
      topicsToAvoid: [...new Set(avoid.split(',').map(t => t.trim()).filter(Boolean))].slice(0, 30),
      careNotes: careNotes.trim().slice(0, 2000) || undefined
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const input = 'w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]';

  return (
    <div className="bg-white/95 backdrop-blur-2xl border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2 text-slate-900">
          <ClipboardCheck className="w-5 h-5 text-emerald-600" />
          <h2 className="text-base sm:text-lg font-black tracking-tight">Day-0 Setup</h2>
        </div>
        <span className="text-xs font-bold text-slate-600">{done} of {steps.length} done</span>
      </div>

      <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
        {steps.map(step => (
          <li key={step.label} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2">
              <span aria-hidden className={step.done ? 'text-emerald-600 font-black' : 'text-slate-400 font-black'}>{step.done ? '✓' : '○'}</span>
              <div>
                <p className="font-bold text-slate-900">{step.label}</p>
                <p className="text-slate-500">{step.detail}</p>
              </div>
            </div>
            {step.section && (
              <button type="button" onClick={() => onOpen(step.section)} className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 font-bold text-slate-800 cursor-pointer whitespace-nowrap">
                {step.done ? 'Review' : 'Add'}
              </button>
            )}
          </li>
        ))}
      </ul>

      <form onSubmit={save} className="space-y-3 text-xs font-bold text-slate-700">
        <p className="text-sm font-black text-slate-900">About {profile.name || 'the patient'}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="space-y-1">How to say their name (pronunciation)
            <input className={input} value={pronunciation} onChange={e => setPronunciation(e.target.value)} maxLength={200} placeholder="e.g. DAY-oo-tah" />
          </label>
          <label className="space-y-1">Topics to avoid (comma separated)
            <input className={input} value={avoid} onChange={e => setAvoid(e.target.value)} placeholder="e.g. the old house, hospital stays" />
          </label>
        </div>
        <label className="block space-y-1">Care notes that help activities go well
          <textarea className={input} rows={2} value={careNotes} onChange={e => setCareNotes(e.target.value)} maxLength={2000} placeholder="e.g. uses a hearing aid on the left; best in the morning" />
        </label>
        <div className="flex items-center gap-3">
          <button type="submit" className="px-4 py-2 rounded-xl bg-[var(--primary-color)] hover:bg-[var(--primary-hover)] text-white font-bold cursor-pointer">Save details</button>
          {saved && <span role="status" className="text-emerald-700">Saved on this device.</span>}
        </div>
      </form>
    </div>
  );
};
