const STORAGE_KEY = 'osm_password_store';

function uid(prefix = 'pwd') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizePasswordEntry(entry) {
  if (!entry || typeof entry !== 'object') return null;
  return {
    id: entry.id || uid('pwd'),
    profileId: entry.profileId || '',
    title: String(entry.title || '').trim(),
    username: String(entry.username || ''),
    password: String(entry.password || ''),
    url: String(entry.url || ''),
    notes: String(entry.notes || ''),
    createdAt: entry.createdAt || new Date().toISOString(),
    updatedAt: entry.updatedAt || new Date().toISOString()
  };
}

export function loadPasswords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.items) ? parsed.items : [];
    return list.map(normalizePasswordEntry).filter(Boolean);
  } catch {
    return [];
  }
}

export function savePasswords(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.isArray(items) ? items : []));
  } catch {
    // Ignore quota/private-mode failures
  }
}

export function createPasswordEntry(partial = {}) {
  return {
    id: partial.id || uid('pwd'),
    profileId: partial.profileId || '',
    title: String(partial.title || '').trim(),
    username: String(partial.username || ''),
    password: String(partial.password || ''),
    url: String(partial.url || ''),
    notes: String(partial.notes || ''),
    createdAt: partial.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

/**
 * Assign legacy password entries (those without a profileId) to the given
 * default profile. Idempotent: entries that already have a profileId are
 * left untouched, so running it repeatedly is a no-op.
 */
export function migratePasswords(profileId) {
  if (!profileId) return 0;
  const items = loadPasswords();
  let changed = 0;
  const next = items.map((entry) => {
    if (!entry.profileId) {
      changed += 1;
      return { ...entry, profileId };
    }
    return entry;
  });
  if (changed > 0) savePasswords(next);
  return changed;
}

export function passwordLabel(entry) {
  if (!entry) return '';
  return entry.title || entry.username || entry.url || 'Untitled login';
}