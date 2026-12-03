import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';

function makeId(prefix = 'id') {
  return `${prefix}_${randomUUID()}`;
}

function safeText(value, maxLength = 5000) {
  return String(value ?? '').trim().slice(0, maxLength);
}

function normalizeOptionalUrl(raw) {
  const value = safeText(raw, 2048);
  if (!value) return '';
  try {
    const parsed = new URL(value);
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.toString() : '';
  } catch {
    return '';
  }
}

function normalizeUrl(raw) {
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

function getTodayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export class LocalDatabase {
  constructor(rootDir, relativeDbPath = 'data/sessions.db') {
    this.rootDir = rootDir;
    this.db = null;
    this.currentDbPath = null;
    this.open(relativeDbPath);
  }

  resolveDbPath(dbPath) {
    const target = dbPath && dbPath.trim() ? dbPath.trim() : 'data/sessions.db';
    return path.isAbsolute(target) ? target : path.resolve(this.rootDir, target);
  }

  open(dbPath) {
    const resolved = this.resolveDbPath(dbPath);
    if (this.db && this.currentDbPath === resolved) return;

    this.close();
    const dir = path.dirname(resolved);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    this.db = new DatabaseSync(resolved);
    this.currentDbPath = resolved;
    this.db.exec(`
      PRAGMA foreign_keys = ON;
      PRAGMA journal_mode = WAL;

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'saved',
        day_key TEXT,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS tabs (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        title TEXT NOT NULL,
        url TEXT NOT NULL,
        fav_icon_url TEXT DEFAULT '',
        loved INTEGER NOT NULL DEFAULT 0,
        description TEXT DEFAULT '',
        created_at TEXT NOT NULL,
        position INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_tabs_session_id ON tabs(session_id);

      CREATE TABLE IF NOT EXISTS searches (
        id TEXT PRIMARY KEY,
        keyword TEXT NOT NULL,
        date TEXT NOT NULL,
        results_json TEXT NOT NULL DEFAULT '[]'
      );

      CREATE TABLE IF NOT EXISTS backups (
        id TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        created_at TEXT NOT NULL,
        session_count INTEGER NOT NULL DEFAULT 0,
        link_count INTEGER NOT NULL DEFAULT 0,
        data_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sync_sessions (
        id TEXT PRIMARY KEY,
        payload_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS captures (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        url TEXT NOT NULL,
        captured_at TEXT NOT NULL
      );
    `);

    // Guarded migration: add the notes column to pre-existing databases.
    const sessionCols = this.db.prepare('PRAGMA table_info(sessions)').all();
    if (!sessionCols.some((c) => c.name === 'notes')) {
      this.db.exec("ALTER TABLE sessions ADD COLUMN notes TEXT NOT NULL DEFAULT ''");
    }
  }

  close() {
    if (this.db) {
      this.db.close();
      this.db = null;
      this.currentDbPath = null;
    }
  }

  withTransaction(fn) {
    this.db.exec('BEGIN');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  // --- Sessions & Tabs ---
  getAllSessions() {
    const sessionRows = this.db
      .prepare('SELECT * FROM sessions ORDER BY updated_at DESC, created_at DESC')
      .all();

    const tabRows = this.db
      .prepare('SELECT * FROM tabs ORDER BY position ASC, created_at ASC')
      .all();

    const tabsBySession = new Map();
    for (const row of tabRows) {
      const list = tabsBySession.get(row.session_id) || [];
      list.push({
        id: row.id,
        title: row.title,
        url: row.url,
        favIconUrl: row.fav_icon_url || '',
        loved: Boolean(row.loved),
        description: row.description || '',
        createdAt: row.created_at
      });
      tabsBySession.set(row.session_id, list);
    }

    return sessionRows.map((s) => ({
      id: s.id,
      name: s.name,
      type: s.type,
      dayKey: s.day_key || null,
      notes: s.notes || '',
      createdAt: s.created_at,
      updatedAt: s.updated_at,
      tabs: tabsBySession.get(s.id) || []
    }));
  }

  saveSession(session) {
    const now = new Date().toISOString();
    const id = session.id || makeId('ses');
    const type = ['saved', 'daily', 'autosaved'].includes(session.type) ? session.type : 'saved';
    const dayKey = type === 'daily' ? (session.dayKey || getTodayKey()) : null;
    const name = safeText(session.name, 200) || `Session ${new Date().toLocaleString()}`;
    const notes = safeText(session.notes, 10000);
    const createdAt = session.createdAt || now;
    const tabs = Array.isArray(session.tabs) ? session.tabs : [];

    this.withTransaction(() => {
      this.db
        .prepare(
          `INSERT INTO sessions (id, name, type, day_key, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             type = excluded.type,
             day_key = excluded.day_key,
             notes = excluded.notes,
             updated_at = excluded.updated_at`
        )
        .run(id, name, type, dayKey, notes, createdAt, now);

      this.db.prepare('DELETE FROM tabs WHERE session_id = ?').run(id);

      const insertTab = this.db.prepare(
        `INSERT INTO tabs (id, session_id, title, url, fav_icon_url, loved, description, created_at, position)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      tabs.forEach((t, idx) => {
        const url = normalizeUrl(t?.url);
        if (!url) throw new Error(`Tab ${idx + 1} has an invalid URL`);
        const tabId = safeText(t.id, 120) || makeId('tab');
        insertTab.run(
          tabId,
          id,
          safeText(t.title, 500) || url,
          url,
          normalizeOptionalUrl(t.favIconUrl),
          t.loved ? 1 : 0,
          safeText(t.description, 2000),
          t.createdAt || now,
          idx
        );
      });
    });

    return this.getAllSessions().find((s) => s.id === id);
  }

  renameSession(id, newName) {
    const now = new Date().toISOString();
    this.db
      .prepare('UPDATE sessions SET name = ?, updated_at = ? WHERE id = ?')
      .run(safeText(newName, 200), now, id);
    return this.getAllSessions().find((s) => s.id === id) || null;
  }

  deleteSession(id) {
    this.db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
  }

  addTabsToSession(sessionId, newTabs = []) {
    const existing = this.getAllSessions().find((s) => s.id === sessionId);
    if (!existing) throw new Error('Session not found');
    const seenUrls = new Set((existing.tabs || []).map((t) => t.url));
    const additions = (Array.isArray(newTabs) ? newTabs : [])
      .map((t) => {
        const url = normalizeUrl(t?.url);
        if (!url || seenUrls.has(url)) return null;
        seenUrls.add(url);
        return {
          title: (t.title || '').trim() || url,
          url,
          favIconUrl: normalizeOptionalUrl(t.favIconUrl),
          loved: Boolean(t.loved),
          description: safeText(t.description, 2000)
        };
      })
      .filter(Boolean);

    if (additions.length === 0) return existing;

    return this.saveSession({
      ...existing,
      tabs: [...(existing.tabs || []), ...additions]
    });
  }

  removeTabFromSession(sessionId, tabId) {
    const now = new Date().toISOString();
    this.withTransaction(() => {
      this.db.prepare('DELETE FROM tabs WHERE id = ? AND session_id = ?').run(tabId, sessionId);
      this.db.prepare('UPDATE sessions SET updated_at = ? WHERE id = ?').run(now, sessionId);
    });
    return this.getAllSessions().find((s) => s.id === sessionId) || null;
  }

  toggleTabLoved(sessionId, tabId) {
    const row = this.db
      .prepare('SELECT loved FROM tabs WHERE id = ? AND session_id = ?')
      .get(tabId, sessionId);
    if (!row) return null;
    const nextLoved = row.loved ? 0 : 1;
    const now = new Date().toISOString();
    this.withTransaction(() => {
      this.db
        .prepare('UPDATE tabs SET loved = ? WHERE id = ? AND session_id = ?')
        .run(nextLoved, tabId, sessionId);
      this.db.prepare('UPDATE sessions SET updated_at = ? WHERE id = ?').run(now, sessionId);
    });
    return this.getAllSessions().find((s) => s.id === sessionId) || null;
  }

  addLinksToDaily(links, dayKey = getTodayKey()) {
    const existing = this.db.prepare("SELECT id FROM sessions WHERE type = 'daily' AND day_key = ? LIMIT 1").get(dayKey);
    const full = existing ? this.getAllSessions().find((s) => s.id === existing.id) : null;
    return this.saveSession({ id: full?.id || `daily_${dayKey.replace(/-/g, '')}`, name: `Daily list · ${dayKey}`, type: 'daily', dayKey, tabs: [...(full?.tabs || []), ...(links || [])] });
  }

  // --- Searches ---
  getAllSearches() {
    const rows = this.db.prepare('SELECT * FROM searches ORDER BY date DESC').all();
    return rows.map((r) => {
      let results = [];
      try {
        const parsed = JSON.parse(r.results_json || '[]');
        results = Array.isArray(parsed) ? parsed : [];
      } catch {
        // Keep a damaged search record from breaking the whole workspace.
      }
      return { id: r.id, keyword: r.keyword, date: r.date, results };
    });
  }

  addSearch(search) {
    const id = search.id || makeId('srch');
    const date = search.date || new Date().toISOString();
    const resultsJson = JSON.stringify(Array.isArray(search.results) ? search.results : []);
    this.db
      .prepare(
        `INSERT INTO searches (id, keyword, date, results_json)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           keyword = excluded.keyword,
           date = excluded.date,
           results_json = excluded.results_json`
      )
      .run(id, search.keyword || '', date, resultsJson);
    return { id, keyword: search.keyword || '', date, results: JSON.parse(resultsJson) };
  }

  // --- Backups ---
  getAllBackups() {
    const rows = this.db.prepare('SELECT * FROM backups ORDER BY created_at DESC').all();
    return rows.map((r) => {
      let data = { sessions: [], searches: [] };
      try {
        const parsed = JSON.parse(r.data_json || '{}');
        if (parsed && typeof parsed === 'object') data = parsed;
      } catch {
        // Keep a damaged backup visible so it can be deleted instead of
        // taking down the entire backups view.
      }
      return {
        id: r.id,
        label: r.label,
        createdAt: r.created_at,
        sessionCount: r.session_count,
        linkCount: r.link_count,
        data
      };
    });
  }

  createBackup(label = '') {
    const sessions = this.getAllSessions();
    const searches = this.getAllSearches();
    const linkCount = sessions.reduce((acc, s) => acc + (s.tabs?.length || 0), 0);
    const id = makeId('bak');
    const createdAt = new Date().toISOString();
    const resolvedLabel = label || `Backup ${new Date().toLocaleString()}`;
    const data = { sessions, searches };

    this.db
      .prepare(
        `INSERT INTO backups (id, label, created_at, session_count, link_count, data_json)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(id, resolvedLabel, createdAt, sessions.length, linkCount, JSON.stringify(data));

    return { id, label: resolvedLabel, createdAt, sessionCount: sessions.length, linkCount, data };
  }

  restoreBackup(id) {
    const row = this.db.prepare('SELECT data_json FROM backups WHERE id = ?').get(id);
    if (!row) throw new Error('Backup not found');
    const data = JSON.parse(row.data_json);
    // A restore is intentionally replacement-based: the user has confirmed
    // that the current session and search data should be cleared first.
    this.db.exec('DELETE FROM tabs; DELETE FROM sessions; DELETE FROM searches;');
    return this.importJsonData(data);
  }

  deleteBackup(id) {
    this.db.prepare('DELETE FROM backups WHERE id = ?').run(id);
  }

  // --- Export / Import / Clear ---
  exportAllJson() {
    return {
      format: 'open-session-manager-v1',
      exportedAt: new Date().toISOString(),
      sessions: this.getAllSessions(),
      searches: this.getAllSearches()
    };
  }

  importJsonData(raw) {
    let sessionsToImport = [];
    let searchesToImport = [];

    if (Array.isArray(raw)) {
      sessionsToImport = raw;
    } else if (raw && typeof raw === 'object') {
      if (Array.isArray(raw.sessions)) sessionsToImport = raw.sessions;
      else if (Array.isArray(raw.snapshots)) sessionsToImport = raw.snapshots;
      if (Array.isArray(raw.searches)) searchesToImport = raw.searches;
    }

    let importedSessions = 0;
    for (const s of sessionsToImport) {
      if (!s || typeof s !== 'object') continue;
      const rawTabs = Array.isArray(s.tabs) ? s.tabs : Array.isArray(s.records) ? s.records : [];
      const tabs = rawTabs
        .map((t) => {
          if (!t || typeof t !== 'object') return null;
          const url = normalizeUrl(t.url);
          if (!url) return null;
          return {
            id: safeText(t.id, 120),
            title: safeText(t.title, 500) || url,
            url,
            favIconUrl: normalizeOptionalUrl(t.favIconUrl),
            loved: Boolean(t.loved || t.liked),
            description: safeText(t.description, 2000)
          };
        })
        .filter(Boolean);

      this.saveSession({
        id: s.id,
        name: s.name || s.title || 'Imported Session',
        type: s.type === 'daily' || String(s.id || '').startsWith('daily_') ? 'daily' : s.type === 'autosaved' || s.isAutoSave ? 'autosaved' : 'saved',
        dayKey: s.dayKey || null,
        notes: s.notes || '',
        createdAt: s.createdAt || s.date || new Date().toISOString(),
        tabs
      });
      importedSessions++;
    }

    let importedSearches = 0;
    for (const sr of searchesToImport) {
      if (!sr || !sr.keyword) continue;
      this.addSearch({
        id: safeText(sr.id, 120),
        keyword: safeText(sr.keyword, 500),
        date: safeText(sr.date, 80),
        results: Array.isArray(sr.results) ? sr.results : []
      });
      importedSearches++;
    }

    return { importedSessions, importedSearches };
  }

  replaceWorkspaceData(raw) {
    this.db.exec('DELETE FROM tabs; DELETE FROM sessions; DELETE FROM searches; DELETE FROM backups;');
    const result = this.importJsonData(raw);
    const backups = Array.isArray(raw?.backups) ? raw.backups : [];
    const insertBackup = this.db.prepare(
      `INSERT OR REPLACE INTO backups (id, label, created_at, session_count, link_count, data_json)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const backup of backups) {
      if (!backup?.id || !backup?.data) continue;
      insertBackup.run(
        backup.id,
        backup.label || 'Backup',
        backup.createdAt || new Date().toISOString(),
        Number(backup.sessionCount) || 0,
        Number(backup.linkCount) || 0,
        JSON.stringify(backup.data)
      );
    }
    return { ...result, importedBackups: backups.length };
  }

  clearAllData() {
    this.withTransaction(() => {
      this.db.exec('DELETE FROM tabs; DELETE FROM sessions; DELETE FROM searches; DELETE FROM backups;');
    });
  }

  // --- AutoSave snapshot management ---
  trimAutosavedSnapshots(maxSnapshots = 50) {
    // Keep up to maxSnapshots auto-saved snapshots, newest first.
    if (!Number.isFinite(maxSnapshots) || maxSnapshots <= 0) return 0;
    const rows = this.db
      .prepare("SELECT id FROM sessions WHERE type = 'autosaved' ORDER BY updated_at DESC, created_at DESC")
      .all();
    if (rows.length <= maxSnapshots) return 0;
    const toDelete = rows.slice(maxSnapshots);
    const stmt = this.db.prepare('DELETE FROM sessions WHERE id = ?');
    this.withTransaction(() => {
      for (const row of toDelete) stmt.run(row.id);
    });
    return toDelete.length;
  }

  createAutoSaveSnapshot(label = '') {
    const sessions = this.getAllSessions().filter((s) => s.type !== 'daily' && s.type !== 'autosaved');
    if (sessions.length === 0) return null;
    const now = new Date().toISOString();
    const snapshotName = label || `AutoSave · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

    // Generate fresh IDs for every tab to avoid UNIQUE constraint collisions
    const allTabs = sessions.flatMap((s) =>
      (s.tabs || []).map((t) => ({
        ...t,
        id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
      }))
    );

    // Create a new snapshot (don't reuse existing) and trim to max.
    const snap = this.saveSession({
      id: makeId('autosave'),
      name: snapshotName,
      type: 'autosaved',
      createdAt: now,
      tabs: allTabs
    });

    this.trimAutosavedSnapshots(50);
    return snap;
  }

  // --- Sync Store (in .db) ---
  getSyncSessions() {
    const rows = this.db.prepare('SELECT payload_json, updated_at FROM sync_sessions ORDER BY updated_at DESC').all();
    return {
      sessions: rows.map((r) => JSON.parse(r.payload_json)),
      updatedAt: rows[0]?.updated_at || null
    };
  }

  upsertSyncSessions(incomingSessions = []) {
    const now = new Date().toISOString();
    const stmt = this.db.prepare(
      `INSERT INTO sync_sessions (id, payload_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         payload_json = excluded.payload_json,
         updated_at = excluded.updated_at`
    );

    this.withTransaction(() => {
      for (const s of incomingSessions) {
        if (s && s.id) {
          stmt.run(s.id, JSON.stringify(s), s.updatedAt || now);
        }
      }
    });

    return this.getSyncSessions();
  }

  deleteSyncSession(id) {
    this.db.prepare('DELETE FROM sync_sessions WHERE id = ?').run(id);
    return this.getSyncSessions();
  }

  // --- Bookmarklet Captures (in .db) ---
  addCapture(item) {
    const url = normalizeUrl(item?.url);
    if (!url) throw new Error('Invalid capture URL');
    const entry = {
      id: makeId('cap'),
      title: safeText(item.title, 500) || url,
      url,
      capturedAt: new Date().toISOString()
    };
    this.db
      .prepare('INSERT INTO captures (id, title, url, captured_at) VALUES (?, ?, ?, ?)')
      .run(entry.id, entry.title, entry.url, entry.capturedAt);
    return entry;
  }

  getPendingCaptures() {
    return this.db
      .prepare('SELECT id, title, url, captured_at as capturedAt FROM captures ORDER BY captured_at ASC')
      .all();
  }

  ackCaptures(ids) {
    if (!Array.isArray(ids) || ids.length === 0) {
      this.db.prepare('DELETE FROM captures').run();
      return;
    }
    const stmt = this.db.prepare('DELETE FROM captures WHERE id = ?');
    this.withTransaction(() => {
      for (const id of ids) stmt.run(id);
    });
  }
}
