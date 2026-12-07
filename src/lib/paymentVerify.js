import { fetchUserAndCheck, getUser, isSubscriptionActive, updateSubscriptionStatus } from './userStore';

export async function runVerify(user) {
  // Client-side verification - check current user subscription
  return fetchUserAndCheck(user.uid);
}

export async function runDisconnect(uid) {
  // Disconnect Whop account - set subscription to free
  return updateSubscriptionStatus(uid, 'free', null, null);
}