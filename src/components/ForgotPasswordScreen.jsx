import React, { useState } from 'react';
import { ArrowLeft, Envelope, ArrowRight } from '@phosphor-icons/react';
import { backgroundOverlay } from '../lib/brandAssets';
import { sendPasswordResetEmail } from 'firebase/auth';
import { getFirebaseAuth } from '../lib/firebase';
import BrandLogo from './BrandLogo';
import Button from './ui/Button';
import StatusBanner from './ui/StatusBanner';

export default function ForgotPasswordScreen({ onBackToSignIn }) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid email address.');
      return;
    }

    setBusy(true);
    try {
      const auth = getFirebaseAuth();
      await sendPasswordResetEmail(auth, trimmedEmail);
      setSent(true);
    } catch (err) {
      const code = err.code;
      if (code === 'auth/user-not-found') {
        // Don't reveal whether the email exists
        setSent(true);
      } else if (code === 'auth/invalid-email') {
        setError('Invalid email address.');
      } else {
        setError(err.message || 'Could not send reset email. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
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
            Check your email
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 text-center mt-1 mb-6">
            If an account exists for that email, you&apos;ll receive a password reset link shortly.
          </p>

          <div className="mt-5 pt-4 flex flex-col items-center gap-2 text-center">
            <Button onClick={onBackToSignIn} variant="secondary" className="w-full min-h-[42px]">
              Back to Sign In
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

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
          Reset your password
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 text-center mt-1 mb-6">
          Enter your email and we&apos;ll send you a link to reset your password.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reset-email" className="sr-only">Email</label>
            <div className="relative">
              <Envelope className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                id="reset-email"
                type="email"
                value={email}
                onChange={(e) => { setError(''); setEmail(e.target.value); }}
                placeholder="Enter your email"
                autoComplete="email"
                autoFocus
                className="w-full py-3 pl-10 pr-4 border border-[var(--nb-ink)] rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:shadow-[0_0_0_3px_var(--nb-focus-color)]"
              />
              <Envelope className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            </div>
          </div>

          {error && <StatusBanner type="error">{error}</StatusBanner>}

          <Button type="submit" disabled={busy} className="w-full min-h-[42px]">
            {busy ? 'Sending…' : 'Send reset link'}
            <ArrowRight className="w-4 h-4" />
          </Button>
        </form>

        <div className="mt-5 pt-4 flex flex-col items-center gap-2 text-center">
          <button
            type="button"
            onClick={onBackToSignIn}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Sign In
          </button>
        </div>
      </div>
    </div>
  );
}