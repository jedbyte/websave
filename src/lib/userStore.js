import { getFirebaseDb } from './firebase';
import { doc, getDoc, setDoc, updateDoc, collection, query, where, getDocs, serverTimestamp } from 'firebase/firestore';

const USERS_COLLECTION = 'users';

async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function createUser({ username, password, whopUserId = null, whopAccountId = null }) {
  const db = getFirebaseDb();
  const usernameLower = username.toLowerCase().trim();
  
  const existing = await getDoc(doc(db, USERS_COLLECTION, usernameLower));
  if (existing.exists()) {
    throw new Error('Username already taken');
  }

  const userData = {
    username: usernameLower,
    passwordHash: await hashPassword(password),
    whopUserId,
    whopAccountId,
    subscriptionStatus: whopUserId ? 'active' : 'free',
    subscriptionPlanId: null,
    subscriptionCurrentPeriodEnd: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastVerifiedAt: null
  };

  await setDoc(doc(db, USERS_COLLECTION, usernameLower), userData);
  return { ...userData, passwordHash: undefined };
}

export async function verifyUser(username, password) {
  const db = getFirebaseDb();
  const usernameLower = username.toLowerCase().trim();
  
  const userDoc = await getDoc(doc(db, USERS_COLLECTION, usernameLower));
  if (!userDoc.exists()) {
    return { success: false, error: 'Invalid credentials' };
  }

  const user = userDoc.data();
  const inputHash = await hashPassword(password);
  if (user.passwordHash !== inputHash) {
    return { success: false, error: 'Invalid credentials' };
  }

  return { success: true, user: { ...user, passwordHash: undefined } };
}

export async function getUser(username) {
  const db = getFirebaseDb();
  const usernameLower = username.toLowerCase().trim();
  
  const userDoc = await getDoc(doc(db, USERS_COLLECTION, usernameLower));
  if (!userDoc.exists()) return null;
  
  const user = userDoc.data();
  return { ...user, passwordHash: undefined };
}

export async function linkWhopAccount(username, whopUserId, whopAccountId, planId, currentPeriodEnd) {
  const db = getFirebaseDb();
  const usernameLower = username.toLowerCase().trim();
  
  await updateDoc(doc(db, USERS_COLLECTION, usernameLower), {
    whopUserId,
    whopAccountId,
    subscriptionStatus: 'active',
    subscriptionPlanId: planId,
    subscriptionCurrentPeriodEnd: currentPeriodEnd,
    lastVerifiedAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  
  return getUser(usernameLower);
}

export async function updateSubscriptionStatus(username, status, planId = null, currentPeriodEnd = null) {
  const db = getFirebaseDb();
  const usernameLower = username.toLowerCase().trim();
  
  const updateData = {
    subscriptionStatus: status,
    lastVerifiedAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  
  if (planId) updateData.subscriptionPlanId = planId;
  if (currentPeriodEnd) updateData.subscriptionCurrentPeriodEnd = currentPeriodEnd;
  
  await updateDoc(doc(db, USERS_COLLECTION, usernameLower), updateData);
  return getUser(usernameLower);
}

export async function getUsersByWhopUserId(whopUserId) {
  const db = getFirebaseDb();
  const q = query(collection(db, USERS_COLLECTION), where('whopUserId', '==', whopUserId));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), passwordHash: undefined }));
}

export async function getAllSubscribedUsers() {
  const db = getFirebaseDb();
  const q = query(collection(db, USERS_COLLECTION), where('subscriptionStatus', '==', 'active'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), passwordHash: undefined }));
}

export function isSubscriptionActive(user) {
  if (!user) return false;
  if (user.subscriptionStatus !== 'active') return false;
  if (user.subscriptionCurrentPeriodEnd) {
    const endDate = user.subscriptionCurrentPeriodEnd.toDate ? user.subscriptionCurrentPeriodEnd.toDate() : new Date(user.subscriptionCurrentPeriodEnd);
    if (endDate < new Date()) return false;
  }
  return true;
}