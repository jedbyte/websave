const STORAGE_KEY = 'osm_profile_store';
const VERSION = 1;

export const PROFILE_COLORS = [
  '#2563eb',
  '#059669',
  '#9333ea',
  '#e11d48',
  '#d97706',
  '#0891b2',
  '#7c3aed',
  '#db2777'
];

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function defaultStore() {
  const id = uid('prof');
  return {
    version: VERSION,
    profiles: [
      {
        id,
        name: 'Default Space',
        color: PROFILE_COLORS[0],
        folderId: '',
        tags: [],
        proxyId: '',
        createdAt: new Date().toISOString()
      }
    ],
    folders: [],
    proxies: [],
  sessionMeta: {},
  cookies: {},
  cookieGroups: {}
};
}

export function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultStore();
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== VERSION || !Array.isArray(parsed.profiles)) {
      return defaultStore();
    }
    return {
      version: VERSION,
      profiles: parsed.profiles,
      folders: Array.isArray(parsed.folders) ? parsed.folders : [],
      proxies: Array.isArray(parsed.proxies) ? parsed.proxies : [],
    sessionMeta: parsed.sessionMeta || {},
    cookies: parsed.cookies || {},
    cookieGroups: parsed.cookieGroups || {},
    ...parsed
  };
  } catch {
    return defaultStore();
  }
}

export function saveStore(store) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota/private-mode failures
  }
}

function protocolLabel(protocol) {
  return String(protocol || 'http').toUpperCase();
}

export function proxyLabel(proxy) {
  if (!proxy) return 'No proxy';
  return `${protocolLabel(proxy.protocol)} ${proxy.host}:${proxy.port}`;
}