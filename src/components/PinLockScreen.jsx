import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeSlash } from '@phosphor-icons/react';
import { backgroundOverlay } from '../lib/brandAssets';
import BrandLogo from './BrandLogo';
import Button from './ui/Button';
import StatusBanner from './ui/StatusBanner';

export default function PinLockScreen({
  onUnlock,
  onBackToLanding,
  onForgotPin,
  onVerify
}) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState(false);

  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (await onVerify?.(pin)) {
        setError(false);
        await onUnlock();
        return;
      }
      setError(true);
      setPin('');
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4 transition-colors">
      <img
        src={backgroundOverlay}
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none fixed inset-0 h-full w-full object-cover opacity-50 dark:opacity-40"
      />

      <div className="relative z-10 nb-panel bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-8 w-full max-w-sm animate-nb-pop">
        <div className="flex justify-center mb-5">
          <BrandLogo className="h-8 w-auto" />
        </div>

        <h1 className="text-lg font-semibold text-slate-900 dark:text-white text-center">
          Sign in to workspace
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 text-center mt-1 mb-6">
          Enter your PIN or password to unlock your saved sessions.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <input
              type={showPin ? 'text' : 'password'}
              maxLength={32}
              value={pin}
              onChange={(e) => {
                setError(false);
                setPin(e.target.value);
              }}
              placeholder="Enter PIN or password"
              autoFocus
              className="w-full text-center tracking-widest text-base font-mono py-3 pl-4 pr-10 border border-[var(--nb-ink)] rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:shadow-[0_0_0_3px_var(--nb-focus-color)]"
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

          {error && (
            <StatusBanner type="error">
              Incorrect PIN or password. Please try again.
            </StatusBanner>
          )}

          <Button type="submit" disabled={busy} className="w-full min-h-[42px]">
            Sign in
          </Button>
        </form>

        {(onBackToLanding || onForgotPin) && (
          <div className="mt-5 pt-4 flex flex-col items-center gap-2 text-center">
            {onForgotPin && (
              <button
                type="button"
                onClick={onForgotPin}
                className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline"
              >
                Forgot PIN? Start fresh instead
              </button>
            )}
            {onBackToLanding && (
              <button
                type="button"
                onClick={onBackToLanding}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to WebSave home
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
