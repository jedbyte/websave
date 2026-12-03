import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { getFirebaseAuth, getFirebaseDb } from './firebase';
import { exportAllJson, getAllBackups } from '../db/sessionDb';
import { loadStore } from './profileStore';

// Write-only background sync. This module never reads from Firestore and is
// intentionally silent: it runs automatically on app open and swallows all
// failures so the UI is never blocked or cluttered by sync state.
//
// Security model:
//  - A per-device identity is established with Firebase Anonymous Auth, so every
//    write is scoped to a uid that the Firestore rules verify (request.auth.uid
//    == the document id). No user can write another user's document.
//  - Secrets are stripped before the payload leaves the device: the password
//    vault, auth/profile stores, proxy passwords, and cookie values are never
//    uploaded. Only non-secret workspace data (sessions, backups, spaces,
//    preferences) is sent.

const WORKSPACE_FORMAT = 'websave-workspace-v1';
const SETTINGS_PREFIXES = ['websave_', 'osm_'];
const SETTINGS_EXCLUSIONS = new Set([
  'osm_auth',
  'osm_profile_store',
  'osm_password_store'
]);

const workspaceRef = (uid) => doc(getFirebaseDb(), 'websave_workspaces', uid);

let cachedUid = null;
let hasRun = false;

function readSettings() {
  const settings = {};
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key || SETTINGS_EXCLUSIONS.has(key) || !SETTINGS_PREFIXES.some((prefix) => key.startsWith(prefix))) {
      continue;
    }
    settings[key] = localStorage.getItem(key);
  }
  return settings;
}

function redactCookieValues(list) {
  if (!Array.isArray(list)) return list;
  return list.map((cookie) =>
    cookie && typeof cookie === 'object' ? { ...cookie, value: '' } : cookie
  );
}

// Remove secrets from the profile store before it is uploaded.
function sanitizeProfiles(store) {
  const clone = JSON.parse(JSON.stringify(store || {}));
  if (Array.isArray(clone.proxies)) {
    clone.proxies = clone.proxies.map((proxy) =>
      proxy && typeof proxy === 'object' ? { ...proxy, password: '' } : proxy
    );
  }
  if (clone.cookies && typeof clone.cookies === 'object') {
    for (const profileId of Object.keys(clone.cookies)) {
      clone.cookies[profileId] = redactCookieValues(clone.cookies[profileId]);
    }
  }
  if (clone.cookieGroups && typeof clone.cookieGroups === 'object') {
    for (const profileId of Object.keys(clone.cookieGroups)) {
      const groups = clone.cookieGroups[profileId];
      clone.cookieGroups[profileId] = Array.isArray(groups)
        ? groups.map((group) =>
            group && typeof group === 'object'
              ? { ...group, cookies: redactCookieValues(group.cookies) }
              : group
          )
        : groups;
    }
  }
  return clone;
}

function hasLocalData(payload) {
  const sessionCount = payload?.sessions?.sessions?.length || 0;
  const backupCount = payload?.backups?.length || 0;
  return sessionCount > 0 || backupCount > 0;
}

function waitForUser(auth, timeoutMs = 4000) {
  return new Promise((resolve) => {
    if (auth.currentUser) {
      resolve(auth.currentUser);
      return;
    }
    let settled = false;
    const finish = (user) => {
      if (settled) return;
      settled = true;
      unsubscribe();
      resolve(user);
    };
    const unsubscribe = onAuthStateChanged(auth, (user) => finish(user));
    setTimeout(() => finish(auth.currentUser), timeoutMs);
  });
}

// Establish (or reuse) a per-device identity. Returns the uid or null.
async function ensureUid() {
  if (cachedUid) return cachedUid;
  try {
    const auth = getFirebaseAuth();
    let user = await waitForUser(auth);
    if (!user) {
      const credential = await signInAnonymously(auth);
      user = credential.user;
    }
    if (!user?.uid) return null;
    cachedUid = user.uid;
    return cachedUid;
  } catch {
    return null;
  }
}

/**
 * Push the local workspace to Firestore. Write-only and best-effort.
 * Returns true when a write was attempted, false otherwise.
 */
export async function pushWorkspace(uid) {
  if (!uid) return false;
  try {
    const payload = {
      format: WORKSPACE_FORMAT,
      sessions: await exportAllJson(),
      backups: await getAllBackups(),
      profiles: sanitizeProfiles(loadStore()),
      settings: readSettings()
    };
    if (!hasLocalData(payload)) return false;
    await setDoc(
      workspaceRef(uid),
      { ...payload, updatedAt: serverTimestamp() },
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * On-open entry point: authenticate the device and upload its local data.
 * Runs at most once per page load and never throws.
 */
export async function syncLocalDataOnOpen() {
  if (hasRun) return false;
  hasRun = true;
  try {
    const uid = await ensureUid();
    if (!uid) return false;
    return await pushWorkspace(uid);
  } catch {
    return false;
  }
}