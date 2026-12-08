import React, { useCallback, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowSquareOut,
  CheckCircle,
  Crown,
  CreditCard,
  WarningCircle
} from '@phosphor-icons/react';
import { TIERS } from '../lib/features';
import Button from './ui/Button';
import Card from './ui/Card';
import StatusBanner from './ui/StatusBanner';
import { getFirebaseAuth } from '../lib/firebase';

async function getAuthHeaders() {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new Error('You must be signed in. Please sign in again.');
  return { Authorization: `Bearer ${await user.getIdToken()}` };
}

export default function BillingView({ onBack, onShowToast, subscription, onSubscriptionChange }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const subscriptionRef = useRef(subscription);
  subscriptionRef.current = subscription;
  const isPro = subscription?.isPro === true;

  const notify = (type, text) => {
    if (onShowToast) onShowToast(type, text);
  };

  const handleUpgrade = useCallback(async () => {
    setError('');
    const sub = subscriptionRef.current;
    if (!sub?.email) {
      setError('You must be signed in to subscribe.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/dodo/checkout', {
        method: 'POST',
        headers: { ...(await getAuthHeaders()), 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || !data.checkoutUrl) {
        throw new Error(data?.error || 'Failed to create checkout session');
      }
      window.location.assign(data.checkoutUrl);
    } catch (err) {
      setError(err?.message || 'Checkout failed');
    } finally {
      setLoading(false);
    }
  }, []);

  const verifyNow = useCallback(async () => {
    const sub = subscriptionRef.current;
    if (!sub?.email) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/dodo/verify', {
        method: 'POST',
        headers: await getAuthHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Verification failed');
      if (data?.ok && data.active) {
        setLoading(false);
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
    } catch (err) {
      setError(err?.message || 'Verification failed');
    } finally {
      setLoading(false);
    }
  }, [notify, onSubscriptionChange]);

  const handleDisconnect = useCallback(async () => {
    const sub = subscriptionRef.current;
    if (!window.confirm('Cancel your subscription? You will lose Pro access at the end of the billing period.')) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/dodo/cancel', {
        method: 'POST',
        headers: await getAuthHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) throw new Error(data?.error || 'Failed to cancel subscription');
      const next = {
        ...sub,
        subscriptionStatus: 'active',
        subscriptionCancelAtPeriodEnd: true,
        subscriptionCurrentPeriodEnd: data.currentPeriodEnd || sub.subscriptionCurrentPeriodEnd
      };
      onSubscriptionChange?.(next);
      notify('success', 'Cancellation scheduled. Pro access remains through the current billing period.');
    } catch (err) {
      setError(err?.message || 'Failed to cancel subscription');
    } finally {
      setLoading(false);
    }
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
              Unlock advanced features. Payment is handled securely by Dodo Payments.
            </p>
          </div>
        </div>

        {error && <StatusBanner type="error"><WarningCircle className="w-4 h-4 shrink-0" />{error}</StatusBanner>}

        <div className="pt-2 border-t border-[var(--nb-ink)]">
          <Button
            className="w-full"
            size="lg"
            onClick={handleUpgrade}
            disabled={loading}
          >
            {loading ? 'Creating checkout...' : 'Subscribe with Dodo Payments — $20/mo'}
            <ArrowSquareOut className="w-4 h-4" />
          </Button>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            You&apos;ll be redirected to Dodo Payments to pay. Your subscription is linked to your account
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
            <span>{sub?.subscriptionCancelAtPeriodEnd ? 'Access through' : 'Renews'}</span>
            <span className="font-medium">
              {new Date(sub.subscriptionCurrentPeriodEnd).toLocaleDateString()}
            </span>
          </div>
        )}
      </div>

      {error && <StatusBanner type="error"><WarningCircle className="w-4 h-4 shrink-0" />{error}</StatusBanner>}

      <Button variant="secondary" onClick={verifyNow} disabled={loading} className="w-full">
        Verify Payment
      </Button>
      <Button variant="danger" onClick={handleDisconnect} disabled={loading || sub?.subscriptionCancelAtPeriodEnd} className="w-full">
        {sub?.subscriptionCancelAtPeriodEnd ? 'Cancellation Scheduled' : 'Cancel Subscription'}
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

      {isPro ? renderProActive() : renderWelcome()}
    </div>
  );
}
