import React, { useState } from 'react';
import { Warning, ArrowLeft, ArrowRight, Eye, EyeSlash, Lock } from '@phosphor-icons/react';
import { clearAllData } from '../db/sessionDb';
import { appIcon, backgroundOverlay } from '../lib/brandAssets';
import { loadStore, PROFILE_COLORS, saveStore, uid } from '../lib/profileStore';
import { TUTORIAL_STORAGE_KEY } from './TutorialOverlay';
import BrandLogo from './BrandLogo';
import Button from './ui/Button';
import StatusBanner from './ui/StatusBanner';

async function wipeWorkspaceForFreshStart() {
  await clearAllData();
  try {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k !== 'websave_theme' && (k.startsWith('websave_') || k.startsWith('osm_') || k.startsWith('ws_'))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore storage errors
  }
  sessionStorage.removeItem('osm_pin_unlocked');
  sessionStorage.removeItem('ws_logged_in');
}

export default function GetStartedScreen({
  isLocked = false,
  onComplete,
  onGoToSignIn,
  onBackToLanding
}) {
  const [spaceName, setSpaceName] = useState('Work & Research');
  const [enableLock, setEnableLock] = useState(true);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [showTour, setShowTour] = useState(true);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (isLocked && !confirmWipe) {
      setError('Confirm that you understand all previously saved data will be permanently erased.');
      return;
    }

    const trimmedSpace = spaceName.trim() || 'Default Space';
    if (enableLock) {
      const trimmedPin = pin.trim();
      if (trimmedPin.length < 4) {
        setError('Please enter a PIN or password with at least 4 characters (or turn off Account Lock).');
        return;
      }
      if (trimmedPin !== confirmPin.trim()) {
        setError('PIN / password entries do not match.');
        return;
      }
    }

    setBusy(true);
    try {
      if (isLocked) {
        await wipeWorkspaceForFreshStart();
      }

      // Create or update the initial workspace profile
      const store = loadStore();
      if (store.profiles.length === 1 && store.profiles[0].name === 'Default Space') {
        store.profiles[0] = { ...store.profiles[0], name: trimmedSpace };
        saveStore(store);
        localStorage.setItem('osm_active_profile', store.profiles[0].id);
      } else if (!store.profiles.some((p) => p.name.toLowerCase() === trimmedSpace.toLowerCase())) {
        const newId = uid('prof');
        store.profiles.push({
          id: newId,
          name: trimmedSpace,
          color: PROFILE_COLORS[store.profiles.length % PROFILE_COLORS.length],
          folderId: '',
          tags: [],
          proxyId: '',
          createdAt: new Date().toISOString()
        });
        saveStore(store);
        localStorage.setItem('osm_active_profile', newId);
      }

      if (showTour) {
        localStorage.removeItem(TUTORIAL_STORAGE_KEY);
      } else {
        localStorage.setItem(TUTORIAL_STORAGE_KEY, 'true');
      }

      await onComplete?.({
        enableLock,
        pin: enableLock ? pin.trim() : ''
      });
    } catch (err) {
      setError(err?.message || 'Could not set up workspace. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-4 transition-colors">
      <img
        src={backgroundOverlay}
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none fixed inset-0 h-full w-full object-cover opacity-50 dark:opacity-40"
      />

      <div className="relative z-10 w-full max-w-md nb-panel bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-7 sm:p-8 animate-nb-pop">
        <div className="flex items-center justify-between mb-6">
          <BrandLogo className="h-7 w-auto" />
          <img
            src={appIcon}
            alt=""
            className="h-9 w-9 rounded-xl object-contain shadow-xs"
          />
        </div>

        <h1 className="text-xl font-bold text-slate-950 dark:text-white">
          {isLocked ? 'Start a fresh WebSave workspace' : 'Set up your WebSave workspace'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 mb-5">
          {isLocked
            ? 'Lost your PIN? You can start fresh below, or sign in with your existing PIN to keep your saved data.'
            : 'Create your first Space and optionally set a PIN or password to lock your account when you log out.'}
        </p>

        {isLocked && (
          <div className="mb-5 rounded-lg border border-[var(--nb-ink)] bg-red-50/90 dark:bg-red-950/45 p-3.5 text-xs text-red-900 dark:text-red-200 space-y-2.5">
            <div className="flex items-start gap-2">
              <Warning className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong>Warning:</strong> Without your PIN, starting fresh will permanently erase all
                previously saved collections, Spaces, passwords, cookies, and recovery snapshots on
                this device.
              </p>
            </div>
            {onGoToSignIn && (
              <button
                type="button"
                onClick={onGoToSignIn}
                className="inline-flex items-center gap-1.5 font-semibold text-brand-700 dark:text-brand-300 hover:underline"
              >
                <Lock className="w-3.5 h-3.5" />
                I remember my PIN — Sign in instead
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="ws-space-name"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              First Space name
            </label>
            <input
              id="ws-space-name"
              type="text"
              maxLength={40}
              value={spaceName}
              onChange={(e) => setSpaceName(e.target.value)}
              placeholder="e.g. Work & Research"
              className="w-full rounded-lg border border-[var(--nb-ink)] bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:shadow-[0_0_0_3px_var(--nb-focus-color)]"
            />
          </div>

          <div className="rounded-lg border border-[var(--nb-ink)] bg-slate-50/80 dark:bg-slate-800/50 p-4 space-y-3">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                <div>
                  <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Set account lock PIN / password
                  </span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    Require a PIN to sign back in after logging out
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={enableLock}
                onChange={(e) => {
                  setEnableLock(e.target.checked);
                  setError('');
                }}
                className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-brand-600 focus:ring-brand-500"
              />
            </label>

            {enableLock && (
              <div className="space-y-2.5 pt-1">
                <div className="relative">
                  <input
                    type={showPin ? 'text' : 'password'}
                    maxLength={32}
                    value={pin}
                    onChange={(e) => {
                      setError('');
                      setPin(e.target.value);
                    }}
                    placeholder="Choose PIN or password (4+ chars)"
                    className="w-full rounded-lg border border-[var(--nb-ink)] bg-white dark:bg-slate-900 px-3.5 py-2.5 pr-10 text-sm text-slate-900 dark:text-white focus:outline-none focus:shadow-[0_0_0_3px_var(--nb-focus-color)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                  >
                    {showPin ? <EyeSlash className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <input
                  type={showPin ? 'text' : 'password'}
                  maxLength={32}
                  value={confirmPin}
                  onChange={(e) => {
                    setError('');
                    setConfirmPin(e.target.value);
                  }}
                  placeholder="Confirm PIN or password"
                  className="w-full rounded-lg border border-[var(--nb-ink)] bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:shadow-[0_0_0_3px_var(--nb-focus-color)]"
                />
              </div>
            )}
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showTour}
              onChange={(e) => setShowTour(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-brand-600 focus:ring-brand-500"
            />
            Show quick interactive tour inside the workspace
          </label>

          {isLocked && (
            <label className="flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-800/60 bg-red-50/60 dark:bg-red-950/30 p-3 text-xs text-red-900 dark:text-red-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={confirmWipe}
                onChange={(e) => {
                  setConfirmWipe(e.target.checked);
                  setError('');
                }}
                className="mt-0.5 rounded border-red-300 dark:border-red-700 text-red-600 focus:ring-red-500"
              />
              <span>
                I understand that all previously saved data on this device will be permanently lost.
              </span>
            </label>
          )}

          {error && <StatusBanner type="error">{error}</StatusBanner>}

          <Button
            type="submit"
            variant={isLocked ? 'danger' : 'primary'}
            loading={busy}
            disabled={isLocked && !confirmWipe}
            className="w-full min-h-[44px]"
          >
            {isLocked ? 'Erase previous data & get started' : 'Launch workspace'}
            <ArrowRight className="w-4 h-4" />
          </Button>
        </form>

        {onBackToLanding && (
          <div className="mt-5 pt-4 text-center">
            <button
              type="button"
              onClick={onBackToLanding}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to WebSave home
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
