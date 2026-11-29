import React, { useMemo, useState } from 'react';
import { Image as ImageIcon, Plus, Pencil, Trash2, CheckCircle2, Archive, Ban, Undo2, X } from 'lucide-react';
import { useSneha } from '../../context/SnehaContext';
import {
  ALLOWED_IMAGE_TYPES, CONSENT_STATEMENT_V1, MEMORY_STATE_LABELS, MEMORY_TYPES, MemoryInput, MemoryRecord, MemoryType,
  MemoryValidationError, needsReview, validateUpload
} from '../../domain/memoryBank';
import { MediaImage } from '../common/MediaImage';

const TYPE_LABELS: Record<MemoryType, string> = {
  person: 'Person', place: 'Place', event: 'Event', food: 'Food', music: 'Music', routine: 'Routine',
  object: 'Object', story: 'Story', hobby: 'Hobby', other: 'Other'
};

type StateFilter = 'all' | 'usable' | 'unverified' | 'outdated' | 'excluded';

const STATE_STYLE: Record<MemoryRecord['confirmation_state'], string> = {
  caregiver_confirmed: 'bg-emerald-100 text-emerald-800',
  corrected: 'bg-sky-100 text-sky-800',
  unverified: 'bg-amber-100 text-amber-900',
  outdated: 'bg-slate-200 text-slate-700'
};

const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString();

interface FormState {
  type: MemoryType;
  title: string;
  description: string;
  person_name: string;
  relationship: string;
  event_date: string;
  review_due: string;
  tags: string;
}

const emptyForm: FormState = { type: 'person', title: '', description: '', person_name: '', relationship: '', event_date: '', review_due: '', tags: '' };

const formFrom = (m: MemoryRecord): FormState => ({
  type: m.type, title: m.title, description: m.description, person_name: m.person_name ?? '', relationship: m.relationship ?? '',
  event_date: m.event_date ?? '', review_due: m.review_due ?? '', tags: m.tags.join(', ')
});

/** Day-0 and ongoing Memory Bank management for caregivers. */
export const MemoryBankPanel: React.FC = () => {
  const {
    profile, memoryBank, memoryBankStatus, addMemoryRecord, editMemoryRecord, setMemoryRecordState,
    setMemoryRecordExcluded, deleteMemoryRecord
  } = useSneha();

  const [typeFilter, setTypeFilter] = useState<'all' | MemoryType>('all');
  const [stateFilter, setStateFilter] = useState<StateFilter>('all');
  const [editing, setEditing] = useState<MemoryRecord | 'new' | null>(null);
  const [excludingId, setExcludingId] = useState<string | null>(null);
  const [excludeReason, setExcludeReason] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const live = useMemo(
    () => memoryBank.filter(m => m.patient_id === profile.id && !m.deleted_at).sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    [memoryBank, profile.id]
  );
  const review = needsReview(live, profile.id, today());
  const shown = live.filter(m =>
    (typeFilter === 'all' || m.type === typeFilter) &&
    (stateFilter === 'all' ||
      (stateFilter === 'usable' && !m.excluded && (m.confirmation_state === 'caregiver_confirmed' || m.confirmation_state === 'corrected')) ||
      (stateFilter === 'unverified' && m.confirmation_state === 'unverified') ||
      (stateFilter === 'outdated' && m.confirmation_state === 'outdated') ||
      (stateFilter === 'excluded' && m.excluded))
  );

  const run = (fn: () => void | Promise<void>, success?: string) => {
    setActionError(null);
    try {
      const result = fn();
      if (result) result.then(() => success && flash(success)).catch(e => setActionError(e instanceof MemoryValidationError ? e.message : 'Could not save on this device.'));
      else if (success) flash(success);
    } catch (e) {
      setActionError(e instanceof MemoryValidationError ? e.message : 'Could not save on this device.');
    }
  };
  const flash = (text: string) => { setNotice(text); setTimeout(() => setNotice(null), 3000); };

  return (
    <div className="bg-white/95 backdrop-blur-xl border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-md space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-[var(--primary-color)]" />
            <span>Personal Memory Bank</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            People, places, events and stories that matter to {profile.honorific || profile.name || 'the patient'}.
            Activities only use memories you have confirmed. Everything is saved on this device.
          </p>
        </div>
        <button
          onClick={() => setEditing('new')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-md transition self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add memory</span>
        </button>
      </div>

      {notice && <p role="status" className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">{notice}</p>}
      {actionError && <p role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">{actionError}</p>}

      {memoryBankStatus === 'loading' && <p className="text-sm text-slate-500">Loading memories…</p>}
      {memoryBankStatus === 'error' && (
        <p role="alert" className="text-sm text-rose-700">The Memory Bank could not be loaded on this device. Nothing has been changed.</p>
      )}

      {memoryBankStatus === 'ready' && (
        <>
          {review.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2">
              <p className="text-sm font-black text-amber-950">Needs your review ({review.length})</p>
              <p className="text-xs text-amber-900">
                Suggestions heard in conversation are not used until you confirm them. Check the details, as speech recognition can mishear.
              </p>
              <ul className="divide-y divide-amber-200">
                {review.map(m => (
                  <li key={m.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span>
                      <strong>{m.title}</strong>{' '}
                      <span className="text-amber-800">
                        {m.confirmation_state === 'unverified' ? `· suggested ${fmtDate(m.created_at)}` : `· review was due ${m.review_due}`}
                      </span>
                    </span>
                    <span className="flex gap-2">
                      {m.confirmation_state === 'unverified' && (
                        <button className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer" onClick={() => run(() => setMemoryRecordState(m.id, 'caregiver_confirmed'), 'Memory confirmed.')}>Confirm</button>
                      )}
                      <button className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 font-bold cursor-pointer" onClick={() => setEditing(m)}>Edit</button>
                      {m.confirmation_state === 'unverified'
                        ? <button className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 font-bold cursor-pointer" onClick={() => run(() => deleteMemoryRecord(m.id), 'Suggestion dismissed.')}>Dismiss</button>
                        : <button className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 font-bold cursor-pointer" onClick={() => run(() => setMemoryRecordState(m.id, 'outdated'), 'Marked as outdated.')}>Mark outdated</button>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="font-bold text-slate-600">Kind
              <select className="ml-2 px-2 py-1.5 rounded-lg border border-slate-300 bg-white font-bold" value={typeFilter} onChange={e => setTypeFilter(e.target.value as typeof typeFilter)}>
                <option value="all">All</option>
                {MEMORY_TYPES.map(t => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
              </select>
            </label>
            <label className="font-bold text-slate-600">Status
              <select className="ml-2 px-2 py-1.5 rounded-lg border border-slate-300 bg-white font-bold" value={stateFilter} onChange={e => setStateFilter(e.target.value as StateFilter)}>
                <option value="all">All</option>
                <option value="usable">Used in activities</option>
                <option value="unverified">Not yet confirmed</option>
                <option value="outdated">Outdated</option>
                <option value="excluded">Not used in activities</option>
              </select>
            </label>
            <span className="text-slate-500">{shown.length} of {live.length}</span>
          </div>

          {live.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-2">
              <p className="text-sm font-bold text-slate-800">No memories yet</p>
              <p className="text-xs text-slate-600">Start with a few familiar people, places or stories. A photo is optional.</p>
            </div>
          ) : shown.length === 0 ? (
            <p className="text-sm text-slate-500">No memories match these filters.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {shown.map(m => (
                <div key={m.id} className={`bg-white border rounded-2xl overflow-hidden shadow-sm flex flex-col ${m.excluded ? 'border-rose-200 opacity-80' : 'border-slate-200'}`}>
                  <div className="h-40 bg-slate-100 relative">
                    <MediaImage mediaId={m.media_id} alt={m.title} name={m.person_name ?? m.title} className="w-full h-full object-cover text-3xl" />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/70 text-white font-black text-[10px] uppercase">{TYPE_LABELS[m.type]}</span>
                    <span className={`absolute top-2 right-2 px-2 py-0.5 rounded-full font-black text-[10px] ${STATE_STYLE[m.confirmation_state]}`}>{MEMORY_STATE_LABELS[m.confirmation_state]}</span>
                  </div>
                  <div className="p-4 space-y-1.5 flex-1">
                    <h3 className="font-extrabold text-slate-900 text-sm break-words">{m.title}</h3>
                    {m.description && <p className="text-xs text-slate-600 line-clamp-3 break-words">{m.description}</p>}
                    {m.person_name && <p className="text-[11px] text-slate-500">Person: <strong>{m.person_name}</strong>{m.relationship ? ` (${m.relationship})` : ''}</p>}
                    {m.event_date && <p className="text-[11px] text-slate-500">When: {m.event_date}</p>}
                    {m.excluded && <p className="text-[11px] font-bold text-rose-700">Not used in activities: {m.exclusion_reason}</p>}
                    {m.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">{m.tags.map(t => <span key={t} className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">#{t}</span>)}</div>
                    )}
                    <p className="text-[10px] text-slate-400 pt-1">
                      {m.source === 'patient_conversation' ? 'Heard in conversation' : `Added by ${m.created_by}`} · {fmtDate(m.created_at)}
                      {m.state_changed_by && m.state_changed_at ? ` · ${MEMORY_STATE_LABELS[m.confirmation_state].toLowerCase()} by ${m.state_changed_by}, ${fmtDate(m.state_changed_at)}` : ''}
                    </p>
                  </div>

                  {excludingId === m.id ? (
                    <div className="p-3 border-t border-slate-100 space-y-2">
                      <label className="block text-[11px] font-bold text-slate-700">Why should this not be used?
                        <input autoFocus value={excludeReason} onChange={e => setExcludeReason(e.target.value)} className="mt-1 w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs" placeholder="e.g. upsetting since the move" />
                      </label>
                      <div className="flex gap-2 justify-end">
                        <button className="px-2.5 py-1 rounded-lg text-xs font-bold text-slate-500 cursor-pointer" onClick={() => setExcludingId(null)}>Cancel</button>
                        <button className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                          onClick={() => run(() => { setMemoryRecordExcluded(m.id, true, excludeReason); setExcludingId(null); setExcludeReason(''); }, 'This memory will not be used in activities.')}>
                          Don't use
                        </button>
                      </div>
                    </div>
                  ) : confirmDeleteId === m.id ? (
                    <div className="p-3 border-t border-slate-100 space-y-2 text-[11px]">
                      <p className="font-bold text-slate-800">Delete this memory{m.media_id ? ' and its photo' : ''} from this device? This cannot be undone.</p>
                      <div className="flex gap-2 justify-end">
                        <button className="px-2.5 py-1 rounded-lg font-bold text-slate-500 cursor-pointer" onClick={() => setConfirmDeleteId(null)}>Keep</button>
                        <button className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold cursor-pointer" onClick={() => run(async () => { await deleteMemoryRecord(m.id); setConfirmDeleteId(null); }, 'Memory deleted.')}>Delete</button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-2 border-t border-slate-100 flex flex-wrap gap-1 text-[11px] font-bold">
                      <button title="Edit" className="px-2 py-1 rounded-lg hover:bg-slate-100 flex items-center gap-1 cursor-pointer" onClick={() => setEditing(m)}><Pencil className="w-3.5 h-3.5" />Edit</button>
                      {m.confirmation_state === 'unverified' || m.confirmation_state === 'outdated' ? (
                        <button className="px-2 py-1 rounded-lg hover:bg-emerald-50 text-emerald-700 flex items-center gap-1 cursor-pointer" onClick={() => run(() => setMemoryRecordState(m.id, 'caregiver_confirmed'), 'Memory confirmed.')}><CheckCircle2 className="w-3.5 h-3.5" />Confirm</button>
                      ) : (
                        <button className="px-2 py-1 rounded-lg hover:bg-slate-100 flex items-center gap-1 cursor-pointer" onClick={() => run(() => setMemoryRecordState(m.id, 'outdated'), 'Marked as outdated.')}><Archive className="w-3.5 h-3.5" />Outdated</button>
                      )}
                      {m.excluded ? (
                        <button className="px-2 py-1 rounded-lg hover:bg-slate-100 flex items-center gap-1 cursor-pointer" onClick={() => run(() => setMemoryRecordExcluded(m.id, false, null), 'This memory can be used again.')}><Undo2 className="w-3.5 h-3.5" />Use again</button>
                      ) : (
                        <button className="px-2 py-1 rounded-lg hover:bg-rose-50 text-rose-700 flex items-center gap-1 cursor-pointer" onClick={() => { setExcludingId(m.id); setExcludeReason(''); }}><Ban className="w-3.5 h-3.5" />Don't use</button>
                      )}
                      <button title="Delete" className="ml-auto px-2 py-1 rounded-lg hover:bg-rose-50 text-slate-500 hover:text-rose-700 cursor-pointer" onClick={() => setConfirmDeleteId(m.id)}><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {editing && (
        <MemoryForm
          memory={editing === 'new' ? null : editing}
          language={profile.primaryLanguage}
          onCancel={() => setEditing(null)}
          onSave={async (input, photo) => {
            if (editing === 'new') await addMemoryRecord(input, { photo: photo && photo !== 'remove' ? photo : undefined });
            else await editMemoryRecord(editing.id, input, photo);
            setEditing(null);
            flash(editing === 'new' ? 'Memory saved on this device.' : 'Changes saved on this device.');
          }}
        />
      )}
    </div>
  );
};

interface MemoryFormProps {
  memory: MemoryRecord | null;
  language: string;
  onCancel: () => void;
  onSave: (input: MemoryInput, photo?: { file: Blob; consentConfirmed: boolean } | 'remove') => Promise<void>;
}

const MemoryForm: React.FC<MemoryFormProps> = ({ memory, language, onCancel, onSave }) => {
  const [form, setForm] = useState<FormState>(memory ? formFrom(memory) : emptyForm);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm(f => ({ ...f, [k]: v }));
  const input = 'w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]';

  const choose = (f: File | undefined) => {
    setError(null);
    if (preview) URL.revokeObjectURL(preview);
    if (!f) { setFile(null); setPreview(null); return; }
    const problem = validateUpload(f);
    if (problem) { setError(problem); setFile(null); setPreview(null); return; }
    setFile(f);
    setRemovePhoto(false);
    setPreview(URL.createObjectURL(f));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (file && !consent) { setError('Tick the permission statement to use this photo.'); return; }
    setSaving(true);
    try {
      await onSave({
        type: form.type, title: form.title, description: form.description, language,
        person_name: form.person_name, relationship: form.relationship,
        event_date: form.event_date || null, review_due: form.review_due || null,
        tags: form.tags.split(',').map(t => t.trim()).filter(Boolean),
        media_id: memory?.media_id ?? null
      }, file ? { file, consentConfirmed: consent } : removePhoto ? 'remove' : undefined);
      if (preview) URL.revokeObjectURL(preview);
    } catch (err) {
      setError(err instanceof MemoryValidationError ? err.message : 'Could not save on this device. Check available storage and try again.');
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-4 border border-slate-200 max-h-[90vh] overflow-y-auto text-xs font-semibold">
        <div className="flex items-start justify-between border-b border-slate-200 pb-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900">{memory ? 'Edit memory' : 'Add a memory'}</h3>
            <p className="text-slate-500 mt-0.5">Use only facts you know to be true. Activities ask about confirmed memories.</p>
          </div>
          <button type="button" onClick={onCancel} aria-label="Close" className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="text-slate-700 font-bold space-y-1">Kind *
            <select className={input} value={form.type} onChange={e => set('type', e.target.value as MemoryType)}>
              {MEMORY_TYPES.map(t => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
            </select>
          </label>
          <label className="text-slate-700 font-bold space-y-1">Title *
            <input className={input} value={form.title} onChange={e => set('title', e.target.value)} maxLength={200} required />
          </label>
        </div>

        <label className="block text-slate-700 font-bold space-y-1">Description
          <textarea className={input} rows={3} value={form.description} onChange={e => set('description', e.target.value)} maxLength={4000} />
        </label>

        {(form.type === 'person' || form.person_name) && (
          <div className="grid grid-cols-2 gap-3">
            <label className="text-slate-700 font-bold space-y-1">Person's name
              <input className={input} value={form.person_name} onChange={e => set('person_name', e.target.value)} maxLength={200} />
            </label>
            <label className="text-slate-700 font-bold space-y-1">Relationship
              <input className={input} value={form.relationship} onChange={e => set('relationship', e.target.value)} maxLength={100} placeholder="e.g. Daughter" />
            </label>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <label className="text-slate-700 font-bold space-y-1">{form.type === 'event' ? 'When it happened' : 'Date (optional)'}
            <input type="date" className={input} value={form.event_date} onChange={e => set('event_date', e.target.value)} />
          </label>
          <label className="text-slate-700 font-bold space-y-1">Check again on (optional)
            <input type="date" className={input} value={form.review_due} onChange={e => set('review_due', e.target.value)} />
          </label>
        </div>

        <label className="block text-slate-700 font-bold space-y-1">Tags (comma separated)
          <input className={input} value={form.tags} onChange={e => set('tags', e.target.value)} />
        </label>

        <div className="space-y-2 p-3 rounded-2xl bg-slate-50 border border-slate-200">
          <p className="text-slate-700 font-bold">Photo (optional)</p>
          {(preview || (memory?.media_id && !removePhoto)) && (
            <div className="h-36 rounded-xl overflow-hidden bg-slate-100">
              {preview ? <img src={preview} alt="Selected photo" className="w-full h-full object-cover" />
                : <MediaImage mediaId={memory?.media_id} alt="Current photo" className="w-full h-full object-cover" />}
            </div>
          )}
          <input type="file" accept={ALLOWED_IMAGE_TYPES.join(',')} onChange={e => choose(e.target.files?.[0])} className="text-xs" />
          <p className="text-slate-500 font-normal">JPEG, PNG or WebP, up to 10 MB. Stored only on this device. SNEHA does not recognise faces; it uses the names you type.</p>
          {memory?.media_id && !file && !removePhoto && (
            <button type="button" className="text-rose-700 font-bold underline cursor-pointer" onClick={() => setRemovePhoto(true)}>Remove current photo</button>
          )}
          {file && (
            <label className="flex items-start gap-2 font-normal text-slate-800">
              <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-0.5" />
              <span>{CONSENT_STATEMENT_V1}</span>
            </label>
          )}
        </div>

        {error && <p role="alert" className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onCancel} className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-800 font-bold cursor-pointer">Cancel</button>
          <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-60 cursor-pointer">
            {saving ? (file ? 'Saving photo…' : 'Saving…') : 'Save memory'}
          </button>
        </div>
      </form>
    </div>
  );
};
