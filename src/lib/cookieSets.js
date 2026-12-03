function uid(prefix = 'set') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createCookieSet(name, cookies) {
  const list = Array.isArray(cookies) ? cookies : [];
  const domains = [...new Set(list.map((c) => c.domain || '(no domain)'))];
  return {
    id: uid('set'),
    name: String(name || '').trim() || 'Untitled group',
    createdAt: new Date().toISOString(),
    cookies: list,
    domains
  };
}

export function cookieSetSummary(set) {
  const count = set?.cookies?.length || 0;
  const domains = set?.domains?.length || 0;
  return `${count} cookie${count === 1 ? '' : 's'} · ${domains} domain${domains === 1 ? '' : 's'}`;
}

const LEGACY_COOKIE_SETS_KEY = 'osm_cookie_sets';

/**
 * Read legacy global cookie sets (pre-profile model) and remove the legacy key
 * so the import only happens once. Returns the sets so the caller can append
 * them to the default profile's cookie groups.
 */
export function migrateLegacyCookieSets() {
  try {
    const raw = localStorage.getItem(LEGACY_COOKIE_SETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.sets)
      ? parsed.sets
      : [];
    localStorage.removeItem(LEGACY_COOKIE_SETS_KEY);
    return list.filter((set) => set && typeof set === 'object');
  } catch {
    return [];
  }
}