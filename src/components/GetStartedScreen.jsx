import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeSlash, Envelope, Lock, WarningCircle, CheckCircle } from '@phosphor-icons/react';
import { backgroundOverlay } from '../lib/brandAssets';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { getFirebaseAuth } from '../lib/firebase';
import { createUser } from '../lib/userStore';
import { loadStore, PROFILE_COLORS, saveStore, uid } from '../lib/profileStore';
import { TUTORIAL_STORAGE_KEY } from './TutorialOverlay';
import BrandLogo from './BrandLogo';
import Button from './ui/Button';
import StatusBanner from './ui/StatusBanner';

export default function GetStartedScreen({ onComplete, onGoToSignIn, onBackToLanding }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [spaceName, setSpaceName] = useState('Work & Research');
  const [showTour, setShowTour] = useState(true);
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
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const auth = getFirebaseAuth();
      const result = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      
      // Create user document in Firestore
      await createUser({
        uid: result.user.uid,
        email: trimmedEmail,
        subscriptionStatus: 'free',
        subscriptionPlanId: null,
        subscriptionCurrentPeriodEnd: null,
        whopUserId: null,
        whopAccountId: null,
      });

      const trimmedSpace = spaceName.trim() || 'Default Space';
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

      await onComplete?.({ uid: result.user.uid, email: trimmedEmail });
    } catch (err) {
      const code = err.code;
      if (code === 'auth/email-already-in-use') {
        setError('This email is already registered. Sign in instead.');
      } else if (code === 'auth/invalid-email') {
        setError('Invalid email address.');
      } else if (code === 'auth/weak-password') {
        setError('Password must be at least 6 characters.');
      } else {
        setError(err.message || 'Could not create account. Please try again.');
      }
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
          <img src={backgroundOverlay} alt="" className="h-9 w-9 rounded-xl object-contain shadow-xs" />
        </div>

        <h1 className="text-xl font-bold text-slate-950 dark:text-white">Create your WebSave account</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 mb-5">
          Your email and password are all you need. Your account keeps your subscription and payment
          status safe across devices.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="signup-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Email
            </label>
            <div className="relative">
              <Envelope className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                id="signup-email"
                type="email"
                maxLength={254}
                value={email}
                onChange={(e) => { setError(''); setEmail(e.target.value); }}
                placeholder="you@example.com"
                autoComplete="email"
                autoFocus
                className="w-full rounded-lg border border-[var(--nb-ink)] bg-white dark:bg-slate-800 px-3.5 py-2.5 pl-10 text-sm text-slate-900 dark:text-white focus:outline-none focus:shadow-[0_0_0_3px_var(--nb-focus-color)]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="signup-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                maxLength={64}
                value={password}
                onChange={(e) => { setError(''); setPassword(e.target.value); }}
                placeholder="Create a password (6+ chars)"
                autoComplete="new-password"
                className="w-full rounded-lg border border-[var(--nb-ink)] bg-white dark:bg-slate-900 px-3.5 py-2.5 pr-10 text-sm text-slate-900 dark:text-white focus:outline-none focus:shadow-[0_0_0_3px_var(--nb-focus-color)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeSlash className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="signup-confirm" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Confirm password
            </label>
            <input
              id="signup-confirm"
              type={showPassword ? 'text' : 'password'}
              maxLength={64}
              value={confirmPassword}
              onChange={(e) => { setError(''); setConfirmPassword(e.target.value); }}
              placeholder="Confirm password"
              autoComplete="new-password"
              className="w-full rounded-lg border border-[var(--nb-ink)] bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:shadow-[0_0_0_3px_var(--nb-focus-color)]"
            />
          </div>

          <div>
            <label htmlFor="ws-space-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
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

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showTour}
              onChange={(e) => setShowTour(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-brand-600 focus:ring-brand-500"
            />
            Show quick interactive tour inside the workspace
          </label>

          {error && <StatusBanner type="error">{error}</StatusBanner>}

          <Button type="submit" variant="primary" loading={busy} className="w-full min-h-[44px]">
            Create account & launch
            <ArrowRight className="w-4 h-4" />
          </Button>
        </form>

        <div className="mt-5 pt-4 flex flex-col items-center gap-2 text-center">
          {onGoToSignIn && (
            <button
              type="button"
              onClick={onGoToSignIn}
              className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline"
            >
              Already have an account? Sign in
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
      </div>
    </div>
  );
}