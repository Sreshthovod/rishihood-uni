import type { SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** True when this build has cloud settings. Without them SNEHA runs on this device only. */
export const isCloudConfigured = Boolean(url && anonKey);

let client: Promise<SupabaseClient> | null = null;

/**
 * Browser Supabase client, used only for sign-in; all data access goes through /api.
 * Loaded on demand so device-only installs never download the library.
 */
export function getSupabase(): Promise<SupabaseClient> | null {
  if (!isCloudConfigured) return null;
  if (!client) {
    client = import('@supabase/supabase-js').then(({ createClient }) =>
      createClient(url!, anonKey!, { auth: { persistSession: true, autoRefreshToken: true } })
    );
  }
  return client;
}

/** /api client using the signed-in caregiver's session, or null in device-only builds. */
export async function getCloudApi(opts: { onServerTime?: (serverMs: number, deviceMs: number) => void } = {}) {
  const loading = getSupabase();
  if (!loading) return null;
  const supabase = await loading;
  const { createApiClient } = await import('./apiClient');
  return createApiClient({
    getAccessToken: async () => (await supabase.auth.getSession()).data.session?.access_token ?? null,
    fetch: (input, init) => fetch(input, init),
    onServerTime: opts.onServerTime
  });
}

/** The signed-in caregiver's access token, or null (signed out, or cloud not configured). */
export async function currentAccessToken(): Promise<string | null> {
  const loading = getSupabase();
  if (!loading) return null;
  return (await (await loading).auth.getSession()).data.session?.access_token ?? null;
}

/** Calls `listener` when the caregiver signs in or out. Returns an unsubscribe function. */
export async function onAuthChange(listener: (signedIn: boolean) => void): Promise<() => void> {
  const loading = getSupabase();
  if (!loading) return () => undefined;
  const { data } = (await loading).auth.onAuthStateChange((_event, session) => listener(Boolean(session)));
  return () => data.subscription.unsubscribe();
}
