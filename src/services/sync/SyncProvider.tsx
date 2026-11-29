import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useSneha } from '../../context/SnehaContext';
import { conversationRepository, syncStore } from '../../data/repo';
import { currentAccessToken, getCloudApi, isCloudConfigured, onAuthChange } from '../cloud/supabaseClient';
import { computeStatus, createSyncRunner, resolveMemoryConflict, resolveProfileConflict, SyncApi, SyncDeps, SyncSnapshot, syncOnce } from './engine';
import { emptyMeta, SyncStatus } from './types';

/**
 * Keeps this device's records and the cloud in step, in the background (docs/OFFLINE_SYNC.md).
 * Syncs on start, sign-in, when the connection returns, every 2 minutes, and 5 s after records change.
 * Never shown on the patient screen; records always save on the device first.
 */

interface SyncContextValue {
  status: SyncStatus;
  syncNow: () => Promise<void>;
  resolveProfile: (choice: 'cloud' | 'device') => Promise<void>;
  resolveMemory: (localId: string, choice: 'cloud' | 'device') => Promise<void>;
}

const initialStatus: SyncStatus = {
  state: 'off', message: null, saved: 0, waiting: 0, synced: 0, conflicts: [], rejected: [],
  notUploaded: { photoMemories: 0, notesWithoutTime: 0 }, lastSyncAt: null, clockSkewMinutes: null
};
const SyncContext = createContext<SyncContextValue>({
  status: initialStatus, syncNow: async () => undefined, resolveProfile: async () => undefined, resolveMemory: async () => undefined
});

export const useSync = () => useContext(SyncContext);

export const SyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const sneha = useSneha();
  const {
    profile, activityLog, activityLogStatus, memoryBank, memoryBankStatus, caregiverObservations, activeRole,
    saveActivitySession, saveActivityAttempt, importCaregiverObservations, importMemoryRecords, updateProfile
  } = sneha;
  const [status, setStatus] = useState<SyncStatus>(initialStatus);
  const [signedIn, setSignedIn] = useState(false);
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const ready = activityLogStatus === 'ready' && memoryBankStatus !== 'loading';

  // The latest records and app functions, read when a sync runs
  const snapRef = useRef<SyncSnapshot | null>(null);
  snapRef.current = { profile, log: activityLog, observations: caregiverObservations, memories: memoryBank, patientSessionActive: activeRole === 'patient' };
  const sinkRef = useRef({ saveActivitySession, saveActivityAttempt, importCaregiverObservations, importMemoryRecords, updateProfile });
  sinkRef.current = { saveActivitySession, saveActivityAttempt, importCaregiverObservations, importMemoryRecords, updateProfile };
  const skewRef = useRef<number | null>(null);
  const onlineRef = useRef(online);
  onlineRef.current = online;

  const deps = useCallback(async (): Promise<SyncDeps> => {
    const token = isCloudConfigured ? await currentAccessToken() : null;
    const api: SyncApi | null = token ? await getCloudApi({ onServerTime: (serverMs, deviceMs) => { skewRef.current = deviceMs - serverMs; } }) : null;
    return {
      api, store: syncStore, online: onlineRef.current, now: () => new Date().toISOString(), clockSkewMs: () => skewRef.current,
      sink: {
        addSessions: async s => s.forEach(x => sinkRef.current.saveActivitySession(x)),
        addAttempts: async a => a.forEach(x => sinkRef.current.saveActivityAttempt(x)),
        addObservations: async o => sinkRef.current.importCaregiverObservations(o),
        putMemories: async m => sinkRef.current.importMemoryRecords(m),
        addTurns: async t => { for (const turn of t) await conversationRepository.add(turn); },
        applyProfile: async p => sinkRef.current.updateProfile(p)
      }
    };
  }, []);

  const runner = useMemo(() => createSyncRunner(async () => {
    const base = snapRef.current;
    if (!base) return;
    const snap: SyncSnapshot = { ...base, turns: await conversationRepository.list(base.profile.id).catch(() => []) };
    if (!isCloudConfigured) {
      const meta = (await syncStore.meta(snap.profile.id)) ?? emptyMeta(snap.profile.id);
      setStatus(computeStatus(snap, await syncStore.rows(snap.profile.id), meta, { state: 'off', message: 'Cloud storage is not set up; records stay on this device.' }));
      return;
    }
    setStatus(prev => ({ ...prev, state: prev.state === 'synced' || prev.state === 'waiting' ? 'syncing' : prev.state }));
    try {
      setStatus(await syncOnce(await deps(), snap));
    } catch (e) {
      setStatus(prev => ({ ...prev, state: 'problem', message: e instanceof Error ? e.message : 'Sync failed' }));
    }
  }), [deps]);

  const syncNow = useCallback(async () => { await runner(); }, [runner]);

  // Sign-in state, and asking the browser to keep this site's storage
  useEffect(() => {
    let off: (() => void) | undefined;
    currentAccessToken().then(t => setSignedIn(Boolean(t))).catch(() => undefined);
    onAuthChange(s => {
      setSignedIn(s);
      if (s) navigator.storage?.persist?.().catch(() => undefined);
    }).then(u => { off = u; }).catch(() => undefined);
    return () => off?.();
  }, []);

  // Connection changes
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);

  // Start, sign-in, back online, patient changed
  useEffect(() => { if (ready) runner(); }, [ready, signedIn, online, profile.id, runner]);

  // Every 2 minutes while online and signed in
  useEffect(() => {
    if (!ready || !signedIn || !online) return;
    const t = setInterval(() => runner(), 120_000);
    return () => clearInterval(t);
  }, [ready, signedIn, online, runner]);

  // 5 s after records change (a session ended, a note or memory was added, the profile was edited)
  const changeKey = `${activityLog.sessions.length}:${activityLog.attempts.length}:${caregiverObservations.length}:${memoryBank.length}:${activityLog.sessions.filter(s => s.end_reason).length}`;
  const profileKey = JSON.stringify(profile);
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => runner(), 5_000);
    return () => clearTimeout(t);
  }, [changeKey, profileKey, ready, runner]);

  const resolveProfile = useCallback(async (choice: 'cloud' | 'device') => {
    const d = await deps();
    if (d.api && snapRef.current) await resolveProfileConflict(d as SyncDeps & { api: SyncApi }, snapRef.current, choice);
    await runner();
  }, [deps, runner]);
  const resolveMemory = useCallback(async (localId: string, choice: 'cloud' | 'device') => {
    const d = await deps();
    if (d.api && snapRef.current) await resolveMemoryConflict(d as SyncDeps & { api: SyncApi }, snapRef.current, localId, choice);
    await runner();
  }, [deps, runner]);

  return <SyncContext.Provider value={{ status, syncNow, resolveProfile, resolveMemory }}>{children}</SyncContext.Provider>;
};
