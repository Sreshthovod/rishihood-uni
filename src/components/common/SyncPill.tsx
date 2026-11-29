import React from 'react';
import { useSync } from '../../services/sync/SyncProvider';

/** Tiny cloud-sync indicator for caregiver screens. */
export const SyncPill: React.FC = () => {
  const { status } = useSync();
  if (status.state === 'off' || status.state === 'not_signed_in') return null;
  const text = status.state === 'offline' ? `Offline · ${status.waiting} waiting`
    : status.state === 'problem' ? 'Sync needs attention'
    : status.state === 'syncing' ? 'Syncing…'
    : status.waiting > 0 ? `${status.waiting} waiting to upload` : 'All uploaded';
  const tone = status.state === 'problem' ? 'bg-rose-500/90' : status.state === 'synced' && status.waiting === 0 ? 'bg-emerald-600/80' : 'bg-amber-500/90';
  return <span data-testid="sync-pill" className={`ml-2 px-2 py-0.5 rounded-full text-[10px] font-black text-white ${tone}`}>{text}</span>;
};
