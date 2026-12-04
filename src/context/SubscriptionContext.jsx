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

  // Re-verify the signed-in account's subscription from Firestore. The account
  // (username/password) is the source of truth; payment status is written there
  // by the Whop webhook. Silent: failures leave the cached value untouched.
  const verify = useCallback(async () => {
    const username = sessionStorage.getItem('ws_user');
    if (!username) {
      setSubscriptionState((prev) => (prev ? null : prev));
      return;
    }
    try {
      const { getUser, isSubscriptionActive } = await import('../lib/userStore');
      const user = await getUser(username);
      if (!user) return;
      const isPro = isSubscriptionActive(user);
      setSubscriptionState((prev) => {
        if (
          prev &&
          prev.username === user.username &&
          prev.isPro === isPro &&
          prev.subscriptionStatus === user.subscriptionStatus &&
          prev.subscriptionCurrentPeriodEnd === user.subscriptionCurrentPeriodEnd
        ) {
          return prev;
        }
        const next = { ...user, isPro };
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
  }, []);

  useEffect(() => {
    verify();
    const onAuth = () => verify();
    window.addEventListener('websave:auth', onAuth);
    return () => window.removeEventListener('websave:auth', onAuth);
  }, [verify]);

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