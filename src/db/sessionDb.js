export function getTodayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function getFaviconUrl(url, enableExternal = false) {
  if (!enableExternal) return '';
  try {
    const u = new URL(url);
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(u.hostname)}&sz=32`;
  } catch {
    return '';
  }
}

export function normalizeUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function makeId(prefix = 'ses') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Parse multi-line text into deduplicated tab objects.
 * Supports: Raw URLs, Pipe (`Title | URL`), Tab-separated (`Title\tURL`), and Markdown (`[Title](URL)`).
 */
export function parseBulkUrls(text, enableFavicons = false, deduplicate = true) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const tabs = [];
  const seen = new Set();
  const pushTab = (title, url) => {
    const normalized = normalizeUrl(url);
    if (!normalized) return;
    if (deduplicate && seen.has(normalized)) return;
    seen.add(normalized);
    tabs.push({
      id: makeId('tab'),
      title: title || '',
      url: normalized,
      favIconUrl: getFaviconUrl(normalized, enableFavicons),
      loved: false,
      description: ''
    });
  };

  for (const line of lines) {
    // Markdown format: [Title](https://...)
    const mdMatch = line.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/i);
    if (mdMatch) {
      pushTab(mdMatch[1], normalizeUrl(mdMatch[2]));
      continue;
    }

    // Tab-separated format: Title\tURL
    if (line.includes('\t')) {
      const parts = line.split('\t').map((s) => s.trim());
      const url = normalizeUrl(parts[parts.length - 1]);
      if (url) {
        pushTab(parts.slice(0, -1).join(' '), url);
        continue;
      }
    }

    // Pipe format: Title | URL
    if (line.includes('|')) {
      const idx = line.lastIndexOf('|');
      const rawTitle = line.slice(0, idx).trim();
      const rawUrl = line.slice(idx + 1).trim();
      const url = normalizeUrl(rawUrl);
      if (url) {
        pushTab(rawTitle, url);
        continue;
      }
    }

    // Plain URL (or multiple space-separated URLs on one line)
    const tokens = line.split(/\s+/);
    let matched = false;
    for (const token of tokens) {
      const url = normalizeUrl(token);
      if (url) {
        pushTab('', url);
        matched = true;
      }
    }

    // Fallback: if nothing matched, try to find any URL-like substring
    if (!matched) {
      const urlLike = line.match(/(https?:\/\/[^\s]+)/i);
      if (urlLike) {
        pushTab('', urlLike[1]);
      } else if (line.length > 3) {
        // Last resort: treat the whole line as a potential domain
        const maybeUrl = normalizeUrl(line);
        if (maybeUrl) pushTab('', maybeUrl);
      }
    }
  }
  return tabs;
}

// --- Local-first data layer ---
//
// WebSave is local-first: the on-device store is authoritative and the app
// must keep working with no account, no network, or when the optional local
// server is unavailable (e.g. static hosting). Every operation therefore
// targets the local Express/SQLite API when it is reachable and transparently
// falls back to a localStorage-backed store otherwise.

const LOCAL_DB_KEY = 'websave_local_db_v1';
const API_TIMEOUT_MS = 15000;

// null = unknown, true = the local API is reachable, false = local-only mode.
// Once a request fails (e.g. static hosting returns 405), we stop attempting the
// network entirely and every call transparently uses the localStorage fallback.
let apiOnline = null;

export async function probeApi() {
  if (apiOnline !== null) return apiOnline;
  try {
    await apiRequest('/sessions');
    apiOnline = true;
  } catch {
    apiOnline = false;
  }
  return apiOnline;
}

function nowIso() {
  return new Date().toISOString();
}

function emptyLocalDb() {
  return { sessions: [], searches: [], backups: [] };
}

function readLocalDb() {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (!raw) return emptyLocalDb();
    const parsed = JSON.parse(raw);
    return {
      sessions: Array.isArray(parsed?.sessions) ? parsed.sessions : [],
      searches: Array.isArray(parsed?.searches) ? parsed.searches : [],
      backups: Array.isArray(parsed?.backups) ? parsed.backups : []
    };
  } catch {
    return emptyLocalDb();
  }
}

function writeLocalDb(db) {
  try {
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
  } catch {
    // Ignore quota/private-mode failures
  }
}

function upsertLocalSession(session) {
  const db = readLocalDb();
  const idx = db.sessions.findIndex((s) => s.id === session.id);
  if (idx >= 0) db.sessions[idx] = session;
  else db.sessions.unshift(session);
  writeLocalDb(db);
  return session;
}

function upsertLocalSearch(search) {
  const db = readLocalDb();
  const idx = db.searches.findIndex((s) => s.id === search.id);
  if (idx >= 0) db.searches[idx] = search;
  else db.searches.unshift(search);
  writeLocalDb(db);
  return search;
}

function upsertLocalBackup(backup) {
  const db = readLocalDb();
  const idx = db.backups.findIndex((b) => b.id === backup.id);
  if (idx >= 0) db.backups[idx] = backup;
  else db.backups.unshift(backup);
  writeLocalDb(db);
  return backup;
}

async function apiRequest(path, { method = 'GET', body } = {}) {
  if (apiOnline === false) throw new Error('Local API unavailable');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const res = await fetch(`/api${path}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
      credentials: 'omit'
    });

    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    if (!res.ok) {
      const err = new Error(data?.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    if (data == null) throw new Error('Local API unavailable');
    return data;
  } catch (err) {
    // Any failure (network, timeout, 404/405 on static hosting) switches the
    // module to local-only so later calls skip the network and use localStorage.
    apiOnline = false;
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function normalizeTab(t, idx) {
  return {
    id: t.id || `tab_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    title: t.title || t.url || 'Untitled',
    url: t.url,
    favIconUrl: t.favIconUrl || '',
    loved: Boolean(t.loved),
    description: t.description || '',
    createdAt: t.createdAt || nowIso()
  };
}

function normalizeSession(session) {
  const now = nowIso();
  const id = session.id || makeId('ses');
  const type = ['saved', 'daily', 'autosaved'].includes(session.type) ? session.type : 'saved';
  const dayKey = type === 'daily' ? session.dayKey || getTodayKey() : null;
  const name = session.name || `Session ${new Date().toLocaleString()}`;
  const notes = session.notes || '';
  const color = session.color || null;
  const colorTone = session.colorTone || null;
  const tabs = (Array.isArray(session.tabs) ? session.tabs : []).map(normalizeTab);
  return {
    id,
    name,
    type,
    dayKey,
    notes,
    color,
    colorTone,
    createdAt: session.createdAt || now,
    updatedAt: now,
    tabs
  };
}

// --- Sessions & tabs ---

export async function getAllSessions() {
  try {
    const data = await apiRequest('/sessions');
    const sessions = Array.isArray(data?.sessions) ? data.sessions : [];
    const db = readLocalDb();
    db.sessions = sessions;
    writeLocalDb(db);
    return sessions;
  } catch {
    return readLocalDb().sessions;
  }
}

export async function saveSession(session) {
  const normalized = normalizeSession(session);
  try {
    const data = await apiRequest('/sessions', { method: 'POST', body: normalized });
    return upsertLocalSession(data?.session || normalized);
  } catch {
    return upsertLocalSession(normalized);
  }
}

export async function deleteSession(id) {
  try {
    await apiRequest(`/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // Fall back to local delete below
  }
  const db = readLocalDb();
  db.sessions = db.sessions.filter((s) => s.id !== id);
  writeLocalDb(db);
}

export async function renameSession(id, newName) {
  const name = String(newName || '').trim();
  try {
    const data = await apiRequest(`/sessions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { name }
    });
    if (data?.session) return upsertLocalSession(data.session);
  } catch {
    // Fall back to local rename below
  }
  const db = readLocalDb();
  const session = db.sessions.find((s) => s.id === id);
  if (session) {
    session.name = name;
    session.updatedAt = nowIso();
    writeLocalDb(db);
  }
  return { id, name };
}

async function getSessionById(id) {
  try {
    const all = await getAllSessions();
    const found = all.find((s) => s.id === id);
    if (found) return found;
  } catch {
    // Fall through to the local store below
  }
  return readLocalDb().sessions.find((s) => s.id === id) || null;
}

export async function updateSessionNotes(id, notes) {
  const existing = await getSessionById(id);
  if (!existing) throw new Error('Session not found');
  return saveSession({ ...existing, notes: String(notes || '') });
}

export async function updateTabNote(sessionId, tabId, description) {
  const existing = await getSessionById(sessionId);
  if (!existing) throw new Error('Session not found');
  const tabs = (existing.tabs || []).map((t) =>
    t.id === tabId ? { ...t, description: String(description || '') } : t
  );
  return saveSession({ ...existing, tabs });
}

export async function updateSessionTabs(sessionId, tabs) {
  const existing = await getSessionById(sessionId);
  if (!existing) throw new Error('Session not found');
  return saveSession({ ...existing, tabs: Array.isArray(tabs) ? tabs : [] });
}

export async function toggleTabLoved(sessionId, tabId) {
  try {
    const data = await apiRequest(
      `/sessions/${encodeURIComponent(sessionId)}/tabs/${encodeURIComponent(tabId)}/love`,
      { method: 'POST' }
    );
    if (data?.session) return upsertLocalSession(data.session);
  } catch {
    // Fall back to local toggle below
  }
  const db = readLocalDb();
  const session = db.sessions.find((s) => s.id === sessionId);
  if (!session) throw new Error('Session not found');
  session.tabs = (session.tabs || []).map((t) =>
    t.id === tabId ? { ...t, loved: !t.loved } : t
  );
  session.updatedAt = nowIso();
  writeLocalDb(db);
  return session;
}

export async function addTabsToSession(sessionId, tabs) {
  const incoming = (tabs || []).map(normalizeTab);
  try {
    const data = await apiRequest(`/sessions/${encodeURIComponent(sessionId)}/tabs`, {
      method: 'POST',
      body: { tabs: incoming }
    });
    if (data?.session) return upsertLocalSession(data.session);
  } catch {
    // Fall back to local append below
  }
  const db = readLocalDb();
  const session = db.sessions.find((s) => s.id === sessionId);
  if (!session) throw new Error('Session not found');
  const seen = new Set((session.tabs || []).map((t) => t.url));
  const merged = [...(session.tabs || [])];
  for (const tab of incoming) {
    if (seen.has(tab.url)) continue;
    seen.add(tab.url);
    merged.push(tab);
  }
  session.tabs = merged;
  session.updatedAt = nowIso();
  writeLocalDb(db);
  return session;
}

export async function removeTabFromSession(sessionId, tabId) {
  try {
    const data = await apiRequest(
      `/sessions/${encodeURIComponent(sessionId)}/tabs/${encodeURIComponent(tabId)}`,
      { method: 'DELETE' }
    );
    if (data?.session) return upsertLocalSession(data.session);
  } catch {
    // Fall back to local removal below
  }
  const db = readLocalDb();
  const session = db.sessions.find((s) => s.id === sessionId);
  if (!session) throw new Error('Session not found');
  session.tabs = (session.tabs || []).filter((t) => t.id !== tabId);
  session.updatedAt = nowIso();
  writeLocalDb(db);
  return session;
}

export async function addLinksToDaily(tabs, dayKey = getTodayKey()) {
  const incoming = (tabs || []).map(normalizeTab);
  try {
    const data = await apiRequest('/daily/links', {
      method: 'POST',
      body: { tabs: incoming, dayKey }
    });
    if (data?.session) return upsertLocalSession(data.session);
  } catch {
    // Fall back to local daily append below
  }
  const db = readLocalDb();
  const existing = db.sessions.find(
    (s) => s.type === 'daily' && (s.dayKey || getTodayKey()) === dayKey
  );
  if (existing) return addTabsToSession(existing.id, incoming);
  return saveSession({
    name: `Daily · ${dayKey}`,
    type: 'daily',
    dayKey,
    tabs: incoming
  });
}

// --- Searches ---

export async function getAllSearches() {
  try {
    const data = await apiRequest('/searches');
    const searches = Array.isArray(data?.searches) ? data.searches : [];
    const db = readLocalDb();
    db.searches = searches;
    writeLocalDb(db);
    return searches;
  } catch {
    return readLocalDb().searches;
  }
}

export async function addSearch(search) {
  const entry = {
    id: search.id || makeId('srch'),
    keyword: search.keyword || '',
    date: search.date || nowIso(),
    results: Array.isArray(search.results) ? search.results : []
  };
  try {
    const data = await apiRequest('/searches', { method: 'POST', body: entry });
    return upsertLocalSearch(data?.search || entry);
  } catch {
    return upsertLocalSearch(entry);
  }
}

export async function deleteSearch(id) {
  try {
    await apiRequest(`/searches/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // Fall back to local delete below
  }
  const db = readLocalDb();
  db.searches = db.searches.filter((s) => s.id !== id);
  writeLocalDb(db);
}

export async function clearSearches() {
  try {
    await apiRequest('/searches', { method: 'DELETE' });
  } catch {
    // Fall back to local clear below
  }
  const db = readLocalDb();
  db.searches = [];
  writeLocalDb(db);
}

// --- Backups ---

export async function getAllBackups() {
  try {
    const data = await apiRequest('/backups');
    const backups = Array.isArray(data?.backups) ? data.backups : [];
    const db = readLocalDb();
    db.backups = backups;
    writeLocalDb(db);
    return backups;
  } catch {
    return readLocalDb().backups;
  }
}

export async function createBackup(label = '') {
  try {
    const data = await apiRequest('/backups', { method: 'POST', body: { label } });
    if (data?.backup) return upsertLocalBackup(data.backup);
  } catch {
    // Fall back to a local backup below
  }
  const db = readLocalDb();
  const sessions = db.sessions;
  const searches = db.searches;
  const linkCount = sessions.reduce((acc, s) => acc + (s.tabs?.length || 0), 0);
  const entry = {
    id: makeId('bak'),
    label: label || `Backup ${new Date().toLocaleString()}`,
    createdAt: nowIso(),
    sessionCount: sessions.length,
    linkCount,
    data: { sessions, searches }
  };
  return upsertLocalBackup(entry);
}

export async function restoreBackup(backupId) {
  try {
    const data = await apiRequest(`/backups/${encodeURIComponent(backupId)}/restore`, {
      method: 'POST'
    });
    return {
      importedSessions: data?.importedSessions || 0,
      importedSearches: data?.importedSearches || 0
    };
  } catch {
    // Fall back to a local restore below
  }
  const db = readLocalDb();
  const backup = db.backups.find((b) => b.id === backupId);
  if (!backup) throw new Error('Backup not found');
  const data = backup.data || { sessions: [], searches: [] };
  db.sessions = [];
  db.searches = [];
  writeLocalDb(db);
  return importJsonData(data);
}

export async function deleteBackup(backupId) {
  try {
    await apiRequest(`/backups/${encodeURIComponent(backupId)}`, { method: 'DELETE' });
  } catch {
    // Fall back to local delete below
  }
  const db = readLocalDb();
  db.backups = db.backups.filter((b) => b.id !== backupId);
  writeLocalDb(db);
}

// --- Export / import / reset ---

export async function exportAllJson() {
  try {
    return await apiRequest('/export');
  } catch {
    const db = readLocalDb();
    return {
      format: 'open-session-manager-v1',
      exportedAt: nowIso(),
      sessions: db.sessions,
      searches: db.searches
    };
  }
}

export async function importJsonData(raw, { replace = false } = {}) {
  try {
    const data = await apiRequest(`/import${replace ? '?replace=true' : ''}`, {
      method: 'POST',
      body: raw
    });
    // Refresh the local cache from the authoritative store when possible.
    try {
      const [sessionsRes, searchesRes] = await Promise.all([
        apiRequest('/sessions'),
        apiRequest('/searches')
      ]);
      const db = readLocalDb();
      db.sessions = Array.isArray(sessionsRes?.sessions) ? sessionsRes.sessions : [];
      db.searches = Array.isArray(searchesRes?.searches) ? searchesRes.searches : [];
      writeLocalDb(db);
    } catch {
      // Ignore cache refresh failures
    }
    return {
      importedSessions: data?.importedSessions || 0,
      importedSearches: data?.importedSearches || 0
    };
  } catch {
    // Fall back to a local import below
  }

  let sessionsToImport = [];
  let searchesToImport = [];
  if (Array.isArray(raw)) sessionsToImport = raw;
  else if (raw && typeof raw === 'object') {
    if (Array.isArray(raw.sessions)) sessionsToImport = raw.sessions;
    if (Array.isArray(raw.searches)) searchesToImport = raw.searches;
  }

  const db = readLocalDb();
  if (replace) {
    db.sessions = [];
    db.searches = [];
  }

  for (const s of sessionsToImport) {
    if (!s || typeof s !== 'object') continue;
    const rawTabs = Array.isArray(s.tabs) ? s.tabs : Array.isArray(s.records) ? s.records : [];
    const tabs = rawTabs
      .map((t) => {
        const url = normalizeUrl(t.url);
        if (!url) return null;
        return normalizeTab({ ...t, url });
      })
      .filter(Boolean);
    const normalized = normalizeSession({ ...s, tabs });
    const idx = db.sessions.findIndex((x) => x.id === normalized.id);
    if (idx >= 0) db.sessions[idx] = normalized;
    else db.sessions.unshift(normalized);
  }

  for (const q of searchesToImport) {
    if (!q || typeof q !== 'object') continue;
    const entry = {
      id: q.id || makeId('srch'),
      keyword: q.keyword || '',
      date: q.date || nowIso(),
      results: Array.isArray(q.results) ? q.results : []
    };
    const idx = db.searches.findIndex((x) => x.id === entry.id);
    if (idx >= 0) db.searches[idx] = entry;
    else db.searches.unshift(entry);
  }

  writeLocalDb(db);
  return {
    importedSessions: sessionsToImport.length,
    importedSearches: searchesToImport.length
  };
}

export async function clearAllData() {
  try {
    await apiRequest('/data', { method: 'DELETE' });
  } catch {
    // Fall back to local clear below
  }
  writeLocalDb(emptyLocalDb());
}

export async function createAutosaveSnapshot(label = '') {
  try {
    const data = await apiRequest('/autosave/trigger', { method: 'POST', body: { label } });
    if (data?.snapshot) return upsertLocalSession(data.snapshot);
    if (data?.message) return null;
  } catch {
    // Fall back to a local snapshot below
  }

  const db = readLocalDb();
  const sources = db.sessions.filter((s) => s.type !== 'daily' && s.type !== 'autosaved');
  if (sources.length === 0) return null;

  const existing = db.sessions.find((s) => s.type === 'autosaved');
  const allTabs = sources.flatMap((s) =>
    (s.tabs || []).map((t) => ({ ...t, id: makeId('snap') }))
  );
  const snapshot = normalizeSession({
    id: existing?.id || makeId('autosave'),
    name: label || 'AutoSave (Latest)',
    type: 'autosaved',
    createdAt: existing?.createdAt || nowIso(),
    tabs: allTabs
  });

  db.sessions = db.sessions.filter((s) => s.type !== 'autosaved');
  db.sessions.unshift(snapshot);
  writeLocalDb(db);
  return snapshot;
}
