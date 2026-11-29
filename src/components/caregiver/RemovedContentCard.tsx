import React from 'react';
import { Flag } from 'lucide-react';
import { useSneha } from '../../context/SnehaContext';
import { EXCLUSION_REASON_LABELS } from '../../domain/contentExclusion';
import { CULTURAL_STORIES, OBJECT_ITEMS } from '../../data/culturalStories';
import { SEQUENCES } from '../activities/PatternSequence';

/** Human-readable name for a content reference such as "story:story-ne-bihu". */
function describe(ref: string): string {
  const [kind, id] = ref.split(/:(.*)/s);
  if (kind === 'object') return `Object: ${OBJECT_ITEMS.find(i => i.id === id)?.name ?? id}`;
  if (kind === 'story') return `Story: ${CULTURAL_STORIES.find(s => s.id === id)?.title ?? id}`;
  if (kind === 'pattern') return `Pattern: ${SEQUENCES.find(p => p.id === id)?.theme ?? id}`;
  return ref;
}

/** Activity content reported as wrong or upsetting for this patient, with the option to turn it back on. */
export const RemovedContentCard: React.FC = () => {
  const { contentExclusions, setContentExclusionActive, profile } = useSneha();
  const forPatient = contentExclusions.filter(e => e.patient_id === profile.id);

  return (
    <div className="bg-white/95 backdrop-blur-2xl border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-xl space-y-4">
      <div className="flex items-center gap-2 text-slate-900 border-b border-slate-100 pb-3">
        <Flag className="w-5 h-5 text-rose-600" />
        <h2 className="text-base sm:text-lg font-black tracking-tight">Removed Activity Content</h2>
      </div>
      {forPatient.length === 0 ? (
        <p className="text-xs sm:text-sm text-slate-600">
          Nothing removed. Use "Report this content" inside an activity to remove an item that is wrong or upsetting for this patient.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {forPatient.map(e => (
            <li key={e.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <div>
                <p className={`font-bold ${e.active ? 'text-slate-900' : 'text-slate-400 line-through'}`}>{describe(e.content_ref)}</p>
                <p className="text-slate-500">
                  {EXCLUSION_REASON_LABELS[e.reason]} · reported {new Date(e.created_at).toLocaleDateString()}
                  {e.active ? '' : ' · turned back on'}
                </p>
              </div>
              <button
                onClick={() => setContentExclusionActive(e.id, !e.active)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer"
              >
                {e.active ? 'Turn back on' : 'Remove again'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
