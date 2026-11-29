import React, { useState } from 'react';
import { Cloud, CloudOff, LogOut } from 'lucide-react';
import { MIN_PASSWORD_LENGTH, useCloudAccount } from '../../hooks/useCloudAccount';
import { useSneha } from '../../context/SnehaContext';
import { useSync } from '../../services/sync/SyncProvider';
import { SyncStatusPanel } from './SyncStatusPanel';

/** Caregiver account for cloud storage. Patients never sign in. */
export const CloudAccountCard: React.FC = () => {
  const account = useCloudAccount();
  const sync = useSync();
  const { removePatientFromDevice } = useSneha();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'sign_in' | 'sign_up'>('sign_in');

  const inputClass = 'w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-2xl text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]';

  return (
    <div className="bg-white/95 backdrop-blur-2xl border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-xl space-y-4">
      <div className="flex items-center gap-2 text-slate-900 border-b border-slate-100 pb-3">
        {account.status === 'not_configured' ? <CloudOff className="w-5 h-5 text-slate-500" /> : <Cloud className="w-5 h-5 text-[var(--primary-color)]" />}
        <h2 className="text-base sm:text-lg font-black tracking-tight">Caregiver Account (Cloud)</h2>
      </div>

      {account.status === 'not_configured' && (
        <p className="text-xs sm:text-sm text-slate-600">
          Cloud storage is not set up for this installation, so all data stays on this device. Use "Download data backup" at the bottom of the page to keep a copy.
        </p>
      )}

      {account.status === 'loading' && <p className="text-xs text-slate-500">Checking sign-in…</p>}

      {account.status === 'signed_in' && account.user && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-slate-700">Signed in as <strong>{account.user.email}</strong>. This patient's records are saved on this device first and uploaded automatically.</p>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={account.signOut}
                disabled={account.busy}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign out</span>
              </button>
              <button
                onClick={() => {
                  const warning = sync.status.waiting > 0
                    ? `${sync.status.waiting} records have not been uploaded yet and will be lost. Remove this patient's data from this device anyway?`
                    : "Remove this patient's data from this device? The copy in the cloud is kept.";
                  if (!window.confirm(warning)) return;
                  removePatientFromDevice();
                  account.signOut();
                }}
                disabled={account.busy}
                className="px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                Sign out and remove data from this device
              </button>
            </div>
          </div>
          <SyncStatusPanel />
        </div>
      )}

      {account.status === 'signed_out' && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            (mode === 'sign_in' ? account.signIn : account.signUp)(email.trim(), password);
          }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs font-bold text-slate-700 space-y-1">
              <span>Email</span>
              <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
            </label>
            <label className="text-xs font-bold text-slate-700 space-y-1">
              <span>Password (at least {MIN_PASSWORD_LENGTH} characters)</span>
              <input
                type="password"
                autoComplete={mode === 'sign_in' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={account.busy}
              className="px-5 py-2.5 rounded-xl bg-[var(--primary-color)] hover:bg-[var(--primary-hover)] text-white font-extrabold text-xs cursor-pointer disabled:opacity-50"
            >
              {mode === 'sign_in' ? 'Sign in' : 'Create account'}
            </button>
            <button
              type="button"
              onClick={() => setMode(mode === 'sign_in' ? 'sign_up' : 'sign_in')}
              className="text-xs font-bold text-[var(--primary-color)] underline cursor-pointer"
            >
              {mode === 'sign_in' ? 'New caregiver? Create an account' : 'Already have an account? Sign in'}
            </button>
          </div>
        </form>
      )}

      {account.error && <p role="alert" className="text-xs font-bold text-rose-700">{account.error}</p>}
      {account.notice && <p role="status" className="text-xs font-bold text-emerald-700">{account.notice}</p>}
    </div>
  );
};
