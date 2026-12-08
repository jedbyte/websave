import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { hasProAccess } from '../lib/features';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { getFirebaseAuth } from '../lib/firebase';
import { getUser, isSubscriptionActive } from '../lib/userStore';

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

  // Re-verify the signed-in account's subscription from Firestore.
  // The account is keyed by Firebase UID.
  const verify = useCallback(async () => {
    const auth = getFirebaseAuth();
    const user = auth.currentUser;
    if (!user) {
      setSubscriptionState((prev) => (prev ? null : prev));
      return;
    }
    try {
      const userDoc = await getUser(user.uid);
      if (!userDoc) return;
      const isPro = isSubscriptionActive(userDoc);
      setSubscriptionState((prev) => {
        if (
          prev &&
          prev.uid === userDoc.uid &&
          prev.isPro === isPro &&
          prev.subscriptionStatus === userDoc.subscriptionStatus &&
          prev.subscriptionCurrentPeriodEnd === userDoc.subscriptionCurrentPeriodEnd &&
          prev.subscriptionCancelAtPeriodEnd === userDoc.subscriptionCancelAtPeriodEnd &&
          prev.dodoSubscriptionId === userDoc.dodoSubscriptionId
        ) {
          return prev;
        }
        const next = { ...userDoc, isPro, email: user.email };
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
    const auth = getFirebaseAuth();
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        verify();
      } else {
        setSubscriptionState(null);
      }
    });
    return () => unsubscribe();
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
