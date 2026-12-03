// Cross-Space duplicate URL detection.
//
// A "duplicate" is the same normalized URL (host + path + query, trailing
// slash ignored, lower-cased host) that appears in more than one collection.
// Results are grouped by URL and only include groups spanning 2+ collections.

export function normalizeUrlKey(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    const path = u.pathname.replace(/\/+$/, '');
    return `${u.hostname.toLowerCase()}${path}${u.search}`.toLowerCase();
  } catch {
    return trimmed.toLowerCase();
  }
}

export function findCrossSpaceDuplicates(sessions = [], getProfileId) {
  const collections = (sessions || []).filter(
    (s) => s && s.type !== 'autosaved' && s.type !== 'daily'
  );

  const byUrl = new Map();

  for (const collection of collections) {
    const profileId = getProfileId ? getProfileId(collection) : collection.profileId || '';
    for (const tab of collection.tabs || []) {
      const key = normalizeUrlKey(tab.url);
      if (!key) continue;
      if (!byUrl.has(key)) byUrl.set(key, []);
      byUrl.get(key).push({ collection, profileId, tab });
    }
  }

  const groups = [];
  for (const [key, entries] of byUrl) {
    const collectionIds = new Set(entries.map((e) => e.collection.id));
    if (collectionIds.size < 2) continue;
    groups.push({
      key,
      url: entries[0].tab.url,
      entries
    });
  }

  groups.sort((a, b) => b.entries.length - a.entries.length);
  return groups;
}