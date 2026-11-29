import { useSyncExternalStore } from 'react';

/**
 * Offline website support (vite-plugin-pwa). The service worker is registered on the website only,
 * not inside the Android app. A new version is announced to caregivers and installed only when they
 * choose to reload, never in the middle of a patient session.
 */

interface PwaState {
  offlineReady: boolean;
  updateReady: boolean;
}

let state: PwaState = { offlineReady: false, updateReady: false };
const listeners = new Set<() => void>();
let applyUpdate: (() => Promise<void>) | null = null;

function set(patch: Partial<PwaState>) {
  state = { ...state, ...patch };
  if (state.offlineReady) document.documentElement.dataset.offlineReady = 'true';
  listeners.forEach(l => l());
}

export async function registerOfflineSupport(): Promise<void> {
  const native = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
  if (native || !('serviceWorker' in navigator) || import.meta.env.DEV) return;
  const { registerSW } = await import('virtual:pwa-register');
  const update = registerSW({
    onOfflineReady: () => set({ offlineReady: true }),
    onNeedRefresh: () => set({ updateReady: true }),
    onRegisteredSW: (_url, registration) => {
      // Already installed from an earlier visit: the app works offline.
      if (registration?.active) set({ offlineReady: true });
    }
  });
  applyUpdate = () => update(true);
}

export const reloadToUpdate = () => applyUpdate?.();

export function usePwaState(): PwaState {
  return useSyncExternalStore(cb => { listeners.add(cb); return () => listeners.delete(cb); }, () => state);
}
