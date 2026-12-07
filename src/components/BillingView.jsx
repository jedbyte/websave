import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowSquareOut,
  CheckCircle,
  Crown,
  CreditCard,
  WarningCircle
} from '@phosphor-icons/react';
import { TIERS, hasProAccess } from '../lib/features';
import { runVerify, runDisconnect } from '../lib/paymentVerify';
import { pollForPayment } from '../lib/paymentPoll';
import Button from './ui/Button';
import Card from './ui/Card';
import StatusBanner from './ui/StatusBanner';

const POLL_INTERVAL_MS = 5000;
const POLL_MAX_ATTEMPTS = 120;

export default function BillingView({ onBack, onShowToast, subscription, onSubscriptionChange }) {
  const [loading, setLoading] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState('');
  const [planId, setPlanId] = useState(import.meta.env.VITE_WHOP_PLAN_ID || '');
  const [checkoutHost, setCheckoutHost] = useState('https://whop.com');
  const pollRef = useRef(null);
  const attemptsRef = useRef(0);
  const subscriptionRef = useRef(subscription);

  useEffect(() => {
    subscriptionRef.current = subscription;
  }, [subscription]);

  const email = subscriptionRef.current?.email;
  const isPro = subscriptionRef.current?.isPro === true;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/whop/config');
        const data = await res.json();
        if (!cancelled && data?.ok) {
          if (data.planId) setPlanId(data.planId);
          if (data.checkoutHost) setCheckoutHost(data.checkoutHost);
        }
      } catch {
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const notify = (type, text) => {
    if (onShowToast) onShowToast(type, text);
  };

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  useEffect(() => stopPolling, [stopPolling]);

  const startCheckout = useCallback(async () => {
    setError('');
    const sub = subscriptionRef.current;
    if (!sub?.email) {
      setError('You must be signed in to subscribe.');
      return;
    }
    const email = sub.email;

    let effectivePlanId = planId;
    let effectiveHost = checkoutHost;
    if (!planId) {
      try {
        const res = await fetch('/api/whop/config');
        const data = await res.json();
        if (data?.ok) {
          if (data.planId) { effectivePlanId = data.planId; setPlanId(data.planId); }
          if (data.checkoutHost) { effectiveHost = data.checkoutHost; setCheckoutHost(data.checkoutHost); }
        }
      } catch {
      }
    }
    if (!effectivePlanId) {
      setError('Billing is not configured yet (missing plan id).');
      return;
    }

    const url = `${effectiveHost}/checkout/${planId}?metadata[email]=${encodeURIComponent(email)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    setWaiting(true);
    attemptsRef.current = 0;
    stopPolling();

    const pollConfig = {
      stopPolling,
      setWaiting,
      fetchUserAndCheck: async (uid) => {
        const { getUser, isSubscriptionActive } = await import('../lib/userStore');
        const user = await getUser(uid);
        return user && (await import('../lib/userStore')).isSubscriptionActive(user) ? user : null;
      },
      onSubscriptionChange,
      notify,
      setError,
      setLoading,
      maxAttempts: POLL_MAX_ATTEMPTS,
      intervalMs: POLL_INTERVAL_MS
    };

    const pollResult = await pollForPayment(email, subscriptionRef.current?.uid, pollConfig);
    if (pollResult.cleanup) {
      // Store cleanup to allow manual stop if needed
      pollRef.current = pollResult.cleanup;
    }
    if (!pollResult.success && pollResult.error) {
      setError(pollResult.error);
      setWaiting(false);
    }
  }, [planId, checkoutHost, notify, onSubscriptionChange, stopPolling]);

  const verifyNow = useCallback(() => {
    const sub = subscriptionRef.current;
    if (!sub?.email) return;
    setLoading(true);
    setError('');
    fetch(`/api/whop/verify/email/${encodeURIComponent(sub.email)}`)
      .then(res => res.json())
      .then(data => {
        if (data?.ok && data.active) {
          stopPolling();
          setWaiting(false);
          import('../lib/userStore').then(({ getUser, isSubscriptionActive }) =>
            getUser(subscriptionRef.current?.uid)
          ).then(user => {
            if (user && isSubscriptionActive(user)) {
              const next = { ...user, isPro: true, email: sub.email };
              onSubscriptionChange?.(next);
              notify('success', 'Payment confirmed — WebSave Pro is active!');
            }
          });
        } else if (data?.ok && !data.active) {
          setError('No completed payment found yet. Finish checkout, then verify again.');
        } else {
          setError(data?.error || 'Verification failed');
        }
      })
      .catch(err => {
        setError(err?.message || 'Verification failed');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [notify, onSubscriptionChange, stopPolling]);

  const handleDisconnect = useCallback(() => {
    const sub = subscriptionRef.current;
    if (!window.confirm('Disconnect your Whop subscription? You will lose Pro access.')) return;
    setLoading(true);
    setError('');
    import('../lib/userStore').then(({ updateSubscriptionStatus }) => {
      const sub = subscriptionRef.current;
      if (sub?.uid) {
        return updateSubscriptionStatus(sub.uid, 'free');
      }
    }).then(() => {
      onSubscriptionChange?.(null);
      notify('success', 'Whop subscription disconnected');
    })
    .catch(err => {
      setError(err?.message || 'Failed to disconnect');
    })
    .finally(() => {
      setLoading(false);
    });
  }, [notify, onSubscriptionChange]);

  const renderTierCards = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-bold text-slate-950 dark:text-white">WebSave Free</h3>
          <span className="text-2xl font-bold text-slate-950 dark:text-white">$0</span>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">The complete core experience.</p>
        <ul className="space-y-2 text-sm">
          {TIERS.FREE.features.map((f, i) => {
            return (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-success-500 shrink-0 mt-0.5" />
                <span className="text-slate-700 dark:text-slate-300">{f.text}</span>
              </li>
            );
          })}
        </ul>
        <div className="mt-4 pt-4 border-t border-[var(--nb-ink)]">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-medium">
            Current Plan
          </span>
        </div>
      </Card>

      <Card className={`p-6 ${TIERS.PRO.highlight ? 'ring-2 ring-brand-500' : ''}`}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <h3 className="text-xl font-bold text-slate-950 dark:text-white">WebSave Pro</h3>
            <Crown className="w-5 h-5 text-yellow-500" />
          </div>
          <div className="text-right">
            <span className="text-2xl font-bold text-brand-600 dark:text-brand-400">$20</span>
            <span className="text-sm text-slate-500 dark:text-slate-400">/month</span>
          </div>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">Everything in Free, plus advanced capabilities.</p>
        <ul className="space-y-2 text-sm">
          {TIERS.PRO.features.map((f, i) => {
            return (
              <li key={i} className={`flex items-start gap-2 ${f.bold ? 'font-semibold' : ''}`}>
                <CheckCircle className="w-4 h-4 text-brand-500 shrink-0 mt-0.5" />
                <span className="text-slate-700 dark:text-slate-300">{f.text}</span>
              </li>
            );
          })}
        </ul>
        <div className="mt-4 pt-4 border-t border-[var(--nb-ink)]">
          {isPro ? (
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-success-100 dark:bg-success-900/30 text-success-700 dark:text-success-400 text-xs font-medium">
              <CheckCircle className="w-3 h-3 mr-1" /> Active
            </span>
          ) : (
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-brand-100 dark:bg-brand-900/30 text-brand-700 dark:text-brand-400 text-xs font-medium">
              Upgrade
            </span>
          )}
        </div>
      </Card>
    </div>
  );

  const renderWelcome = () => (
    <>
      {renderTierCards()}
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5 text-brand-600 dark:text-brand-400" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-slate-950 dark:text-white">Upgrade to WebSave Pro</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Unlock advanced features. Payment is handled securely by Whop.
            </p>
          </div>
        </div>

        {error && <StatusBanner type="error"><WarningCircle className="w-4 h-4 shrink-0" />{error}</StatusBanner>}

        {waiting && (
          <StatusBanner type="info" className="mb-3">
            <div className="flex items-center gap-2">
              <div className="animate-spin rounded-full h-4 w-4 border-2 border-brand-600 border-t-transparent" />
              Waiting for payment confirmation... Complete checkout in the Whop tab, then return here.
            </div>
          </StatusBanner>
        )}

        <div className="pt-2 border-t border-[var(--nb-ink)]">
          <Button
            className="w-full"
            size="lg"
            onClick={startCheckout}
            disabled={loading || waiting}
          >
            {waiting ? 'Waiting for payment...' : 'Subscribe with Whop — $20/mo'}
            <ArrowSquareOut className="w-4 h-4" />
          </Button>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            You&apos;ll be redirected to Whop to pay. Your subscription is linked to your account
            automatically.
          </p>
        </div>
      </Card>
    </>
  );

  const renderProActive = () => {
    const sub = subscriptionRef.current;
    return (
    <Card className="p-6 space-y-4">
      <StatusBanner type="success" className="mb-4">
        <div className="flex items-center gap-2">
          <Crown className="w-5 h-5 text-yellow-500 shrink-0" />
          <div>
            <p className="font-medium">WebSave Pro Active</p>
            <p className="text-sm opacity-80">Logged in as {sub?.email}</p>
          </div>
        </div>
      </StatusBanner>

      <div className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
        <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
          <span>Plan</span>
          <span className="font-medium text-brand-600 dark:text-brand-400">WebSave Pro</span>
        </div>
        <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
          <span>Status</span>
          <span className="font-medium text-success-600 dark:text-success-400">Active</span>
        </div>
        {sub?.subscriptionCurrentPeriodEnd && (
          <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
            <span>Renews</span>
            <span className="font-medium">
              {new Date(sub.subscriptionCurrentPeriodEnd).toLocaleDateString()}
            </span>
          </div>
        )}
      </div>

      {error && <StatusBanner type="error"><WarningCircle className="w-4 h-4 shrink-0" />{error}</StatusBanner>}

      <Button variant="danger" onClick={handleDisconnect} disabled={loading} className="w-full">
        Disconnect Whop Subscription
      </Button>
    </Card>
    );
  };

  return (
    <div className="ws-page space-y-6 max-w-3xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="w-4 h-4" />
          Back to Settings
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white">Billing &amp; Subscription</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Manage your WebSave plan</p>
        </div>
      </div>

      {subscriptionRef.current?.isPro ? renderProActive() : renderWelcome()}
    </div>
  );
}