import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { getSupabase, isCloudConfigured } from '../services/cloud/supabaseClient';

export const MIN_PASSWORD_LENGTH = 8;

type Status = 'not_configured' | 'loading' | 'signed_out' | 'signed_in';

/** Caregiver sign-in state (Supabase Auth, email + password). */
export function useCloudAccount() {
  const [status, setStatus] = useState<Status>(isCloudConfigured ? 'loading' : 'not_configured');
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const loading = getSupabase();
    if (!loading) return;
    let unsubscribe: (() => void) | null = null;
    let cancelled = false;
    loading.then(async supabase => {
      if (cancelled) return;
      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        setUser(session?.user ?? null);
        setStatus(session ? 'signed_in' : 'signed_out');
      });
      unsubscribe = () => data.subscription.unsubscribe();
      const { data: current } = await supabase.auth.getSession();
      if (cancelled) return;
      setUser(current.session?.user ?? null);
      setStatus(current.session ? 'signed_in' : 'signed_out');
    }).catch(() => {
      if (!cancelled) setError('The sign-in service could not be loaded.');
    });
    return () => { cancelled = true; unsubscribe?.(); };
  }, []);

  const run = async (action: () => Promise<{ error: { message: string } | null }>, success?: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { error: authError } = await action();
      if (authError) setError(authError.message);
      else if (success) setNotice(success);
    } catch {
      setError('Could not reach the sign-in service. Check the internet connection.');
    } finally {
      setBusy(false);
    }
  };

  const validate = (email: string, password: string) => {
    if (!/^\S+@\S+\.\S+$/.test(email)) return 'Enter a valid email address.';
    if (password.length < MIN_PASSWORD_LENGTH) return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    return null;
  };

  return {
    status,
    user,
    error,
    notice,
    busy,
    signIn: (email: string, password: string) => {
      const invalid = validate(email, password);
      if (invalid) { setError(invalid); return Promise.resolve(); }
      return run(async () => (await getSupabase()!).auth.signInWithPassword({ email, password }));
    },
    signUp: (email: string, password: string) => {
      const invalid = validate(email, password);
      if (invalid) { setError(invalid); return Promise.resolve(); }
      return run(
        async () => (await getSupabase()!).auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } }),
        'Account created. Open the confirmation link sent to your email, then sign in.'
      );
    },
    signOut: () => run(async () => (await getSupabase()!).auth.signOut())
  };
}
