import { getFirebaseDb } from './firebase';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';

const USERS_COLLECTION = 'users';

export async function createUser({ uid, email, subscriptionStatus = 'free', subscriptionPlanId = null, subscriptionCurrentPeriodEnd = null }) {
  const db = getFirebaseDb();
  const userRef = doc(db, 'users', uid);
  
  const userData = {
    uid,
    email,
    subscriptionStatus,
    subscriptionPlanId,
    subscriptionCurrentPeriodEnd,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastVerifiedAt: null,
  };

  await setDoc(userRef, userData);
  return { ...userData, createdAt: new Date(), updatedAt: new Date() };
}

export async function getUser(uid) {
  const db = getFirebaseDb();
  const userRef = doc(db, 'users', uid);
  const userDoc = await getDoc(userRef);
  if (!userDoc.exists()) return null;
  return { ...userDoc.data(), uid: userDoc.id };
}

export async function updateSubscriptionStatus(uid, status, planId = null, currentPeriodEnd = null) {
  const db = getFirebaseDb();
  const userRef = doc(db, 'users', uid);
  
  const updateData = {
    subscriptionStatus: status,
    lastVerifiedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  
  if (planId) updateData.subscriptionPlanId = planId;
  if (currentPeriodEnd) updateData.subscriptionCurrentPeriodEnd = currentPeriodEnd;
  
  await updateDoc(userRef, updateData);
  return getUser(uid);
}

export function isSubscriptionActive(user) {
  if (!user) return false;
  if (user.subscriptionStatus !== 'active') return false;
  if (user.subscriptionCurrentPeriodEnd) {
    const endDate = user.subscriptionCurrentPeriodEnd.toDate
      ? user.subscriptionCurrentPeriodEnd.toDate()
      : new Date(user.subscriptionCurrentPeriodEnd);
    if (!Number.isFinite(endDate.getTime()) || endDate <= new Date()) return false;
  }
  return true;
}

export async function fetchUserAndCheck(uid) {
  const user = await getUser(uid);
  if (!user) return { user: null, isPro: false };
  return { user, isPro: isSubscriptionActive(user) };
}
