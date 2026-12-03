import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { hasProAccess } from '../lib/features';

const STORAGE_KEY = 'websave_subscription';
const SubscriptionContext = createContext(null);

function readStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function SubscriptionProvider({ children }) {
  const [subscription, setSubscriptionState] = useState(readStored);

  const setSubscription = useCallback((next) => {
    setSubscriptionState(next);
    try {
      if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage failures (private mode, quota, etc.)
    }
  }, []);

  // Best-effort re-verify against the server when we have a Whop user id.
  // Silent: any failure leaves the cached subscription untouched.
  useEffect(() => {
    const whopUserId = subscription?.whopUserId;
    if (!whopUserId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/whop/subscription/${encodeURIComponent(whopUserId)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled || !data?.ok) return;
        const isPro = Boolean(data.hasActiveSubscription);
        setSubscriptionState((prev) => {
          if (!prev) return prev;
          if (prev.isPro === isPro && prev.subscriptionStatus === (isPro ? 'active' : 'free')) {
            return prev;
          }
          const next = {
            ...prev,
            isPro,
            subscriptionStatus: isPro ? 'active' : 'free',
            subscriptionPlanId: data.planId ?? prev.subscriptionPlanId ?? null,
            subscriptionCurrentPeriodEnd:
              data.currentPeriodEnd ?? prev.subscriptionCurrentPeriodEnd ?? null
          };
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      } catch {
        // Offline or server unavailable — keep cached value.
      }
    })();
    return () => {
      cancelled = true;
    };
    // Only re-verify when the whop user id changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subscription?.whopUserId]);

  const isPro = useMemo(() => hasProAccess(subscription), [subscription]);

  const value = useMemo(
    () => ({ subscription, isPro, setSubscription }),
    [subscription, isPro, setSubscription]
  );

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>;
}

export function useSubscription() {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return ctx;
}