import React, { useEffect, useMemo, useState } from 'react';
import { useSneha } from '../../context/SnehaContext';
import { RecordedActivityType } from '../../domain/activityLog';
import { buildEvidenceTimeline, TimelineKind, TimelineNote, TimelineTurn } from '../../domain/evidenceTimeline';
import { conversationRepository } from '../../data/repo';
import { SOURCE_LABELS } from '../../domain/metricDictionary';
import { DEFAULT_PATIENT_TIME_ZONE } from '../../domain/metrics';

const KIND_LABELS: Record<TimelineKind, string> = { session: 'Activity sessions', observation: 'Caregiver notes', plan: 'Plan decisions', conversation: 'Conversations' };
const KIND_STYLE: Record<TimelineKind, string> = {
  session: 'border-l-indigo-500', observation: 'border-l-amber-500', plan: 'border-l-emerald-600', conversation: 'border-l-sky-500'
};

/** Sessions, caregiver notes and plan decisions in one list, newest first, each labelled with its source. */
export const EvidenceTimeline: React.FC<{ from: string; to: string; activityType?: RecordedActivityType }> = ({ from, to, activityType }) => {
  const { profile, activityLog, caregiverObservations, planHistory } = useSneha();
  const [kinds, setKinds] = useState<TimelineKind[]>(['session', 'observation', 'plan', 'conversation']);
  const [turns, setTurns] = useState<TimelineTurn[]>([]);
  useEffect(() => { conversationRepository.list(profile.id).then(setTurns).catch(() => setTurns([])); }, [profile.id, activityLog]);
  const timeZone = profile.timeZone ?? DEFAULT_PATIENT_TIME_ZONE;

  const { entries, undatedNotes } = useMemo(() => {
    const notes: TimelineNote[] = caregiverObservations
      .filter(o => o.patient_id === profile.id)
      .map(o => ({ id: o.observation_id, observed_at: o.observed_at ?? null, category: o.category, effect: o.effect ?? null, note: o.note }));
    return buildEvidenceTimeline({ log: activityLog, notes, plans: planHistory, turns }, { patientId: profile.id, timeZone, from, to, kinds, activityType });
  }, [activityLog, caregiverObservations, planHistory, turns, profile.id, timeZone, from, to, kinds, activityType]);

  const toggle = (k: TimelineKind) => setKinds(prev => (prev.includes(k) ? prev.filter(x => x !== k) : [...prev, k]));
  const time = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <div className="space-y-3" data-testid="evidence-timeline">
      <div className="flex flex-wrap gap-3 text-xs">
        {(Object.keys(KIND_LABELS) as TimelineKind[]).map(k => (
          <label key={k} className="flex items-center gap-1.5 font-bold text-slate-700">
            <input type="checkbox" checked={kinds.includes(k)} onChange={() => toggle(k)} /> {KIND_LABELS[k]}
          </label>
        ))}
      </div>

      {entries.length === 0 ? (
        <p className="text-xs text-slate-500">Nothing recorded in this period.</p>
      ) : (
        <ol className="space-y-2 max-h-[32rem] overflow-y-auto pr-1">
          {entries.map(e => (
            <li key={e.id} className={`p-3 rounded-xl bg-slate-50 border border-slate-200 border-l-4 ${KIND_STYLE[e.kind]} text-xs space-y-0.5`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-slate-900">{e.title}</p>
                <span className="text-slate-500">{time(e.at)}</span>
              </div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{SOURCE_LABELS[e.source]}</p>
              {e.details.map((d, i) => <p key={i} className="text-slate-600">{d}</p>)}
            </li>
          ))}
        </ol>
      )}
      {undatedNotes > 0 && (
        <p className="text-[11px] text-slate-500">{undatedNotes} older caregiver note{undatedNotes > 1 ? 's have' : ' has'} no recorded time and {undatedNotes > 1 ? 'are' : 'is'} not placed on the timeline.</p>
      )}
    </div>
  );
};
