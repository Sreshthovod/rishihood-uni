import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useSync } from '../../services/sync/SyncProvider';

const ENTITY_TEXT: Record<string, string> = {
  activity_session: 'Activity session', activity_attempt: 'Answer', observation: 'Caregiver note', memory: 'Memory Bank entry', profile: 'Patient profile'
};

const STATE_TEXT: Record<string, string> = {
  off: 'Not uploading', not_signed_in: 'Not signed in', offline: 'Offline', syncing: 'Syncing…', synced: 'All records uploaded',
  waiting: 'Waiting to upload', problem: 'Needs attention'
};

const ago = (iso: string | null) => {
  if (!iso) return 'not yet';
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  return min < 1 ? 'just now' : min < 60 ? `${min} min ago` : new Date(iso).toLocaleString('en-IN');
};

/** Cloud sync status for the caregiver: what is saved, waiting, uploaded, and anything that needs a decision. */
export const SyncStatusPanel: React.FC = () => {
  const { status, syncNow, resolveProfile, resolveMemory } = useSync();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } finally { setBusy(false); } };

  return (
    <div className="space-y-2 text-xs sm:text-sm" data-testid="sync-status" data-state={status.state}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`px-2.5 py-1 rounded-full font-black text-xs ${
          status.state === 'synced' ? 'bg-emerald-100 text-emerald-800' : status.state === 'problem' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-900'
        }`}>{STATE_TEXT[status.state]}</span>
        <button type="button" disabled={busy || status.state === 'syncing'} onClick={() => run(syncNow)}
          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-xs inline-flex items-center gap-1.5 disabled:opacity-50">
          <RefreshCw className="w-3.5 h-3.5" /> Sync now
        </button>
      </div>
      {status.message && <p className="text-slate-700">{status.message}</p>}
      <ul className="text-slate-600 space-y-0.5">
        <li>Saved on this device: <strong>{status.saved}</strong> records</li>
        <li>Waiting to upload: <strong>{status.waiting}</strong></li>
        <li>Last upload: <strong>{ago(status.lastSyncAt)}</strong></li>
      </ul>
      {status.clockSkewMinutes !== null && (
        <p className="text-amber-800">This device's clock is about {Math.abs(status.clockSkewMinutes)} minutes {status.clockSkewMinutes > 0 ? 'fast' : 'slow'}. Results are dated by this device's clock; please correct it in the device settings.</p>
      )}
      {status.conflicts.length > 0 && (
        <div className="p-2 rounded-xl border border-rose-200 bg-rose-50 space-y-1.5">
          <p className="font-bold text-rose-900">Changed on another device too</p>
          {status.conflicts.map(c => (
            <div key={`${c.entity}:${c.local_id}`} className="flex flex-wrap items-center gap-2">
              <span>{ENTITY_TEXT[c.entity] ?? c.entity}: {c.detail}</span>
              {(c.entity === 'profile' || c.entity === 'memory') && (
                <>
                  <button type="button" disabled={busy} className="px-2 py-1 rounded-lg border border-slate-300 bg-white font-bold text-xs"
                    onClick={() => run(() => (c.entity === 'profile' ? resolveProfile('cloud') : resolveMemory(c.local_id, 'cloud')))}>Use the cloud version</button>
                  <button type="button" disabled={busy} className="px-2 py-1 rounded-lg border border-slate-300 bg-white font-bold text-xs"
                    onClick={() => run(() => (c.entity === 'profile' ? resolveProfile('device') : resolveMemory(c.local_id, 'device')))}>Keep this device's version</button>
                </>
              )}
            </div>
          ))}
        </div>
      )}
      {status.rejected.length > 0 && (
        <details className="text-rose-800">
          <summary className="cursor-pointer font-bold">{status.rejected.length} record{status.rejected.length > 1 ? 's were' : ' was'} not accepted by the cloud</summary>
          <ul className="list-disc list-inside">{status.rejected.map(r => <li key={`${r.entity}:${r.local_id}`}>{ENTITY_TEXT[r.entity]}: {r.detail}</li>)}</ul>
        </details>
      )}
      <p className="text-slate-500">
        Stay on this device only: photos{status.notUploaded.photoMemories ? ` (including ${status.notUploaded.photoMemories} Memory Bank entr${status.notUploaded.photoMemories > 1 ? 'ies' : 'y'} with a photo)` : ''}, daily plans, reports and the question bank
        {status.notUploaded.notesWithoutTime ? `, and ${status.notUploaded.notesWithoutTime} older note${status.notUploaded.notesWithoutTime > 1 ? 's' : ''} without a recorded time` : ''}.
      </p>
    </div>
  );
};
