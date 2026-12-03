import fs from 'node:fs';
import path from 'node:path';

export const ENV_SCHEMA = [
  { key: 'APP_NAME', type: 'string', default: 'Session Manager', description: 'Display name shown in header and page title' },
  { key: 'APP_VERSION', type: 'string', default: '1.0.0', description: 'Application version label' },
  { key: 'PORT', type: 'number', default: '3001', description: 'Backend HTTP server port' },
  { key: 'HOST', type: 'string', default: '127.0.0.1', description: 'Network interface to bind (use 0.0.0.0 only behind a trusted production edge)' },
  { key: 'CLIENT_PORT', type: 'number', default: '5173', description: 'Vite dev server port' },
  { key: 'DB_PATH', type: 'string', default: 'data/sessions.db', description: 'Path to the local SQLite .db file' },
  { key: 'ENABLE_EXTERNAL_FAVICONS', type: 'boolean', default: 'false', description: 'Fetch site favicons externally (false = 100% offline/local)' },
  { key: 'ENABLE_DAILY_MODE', type: 'boolean', default: 'true', description: 'Keep one optional list of visited links per day' },
  { key: 'ENABLE_CLOUD_SYNC', type: 'boolean', default: 'true', description: 'Enable sync and sync endpoints' },
  { key: 'ENABLE_PIN_LOCK', type: 'boolean', default: 'true', description: 'Allow setting a PIN lock for privacy' },
  { key: 'ENABLE_AUTO_SAVE', type: 'boolean', default: 'true', description: 'Enable periodic auto-save snapshots' },
  { key: 'AUTO_SAVE_INTERVAL_MINUTES', type: 'number', default: '15', description: 'Minutes between automatic workspace snapshots' },
  { key: 'MAX_AUTOSAVE_SNAPSHOTS', type: 'number', default: '50', description: 'Maximum number of auto-saved snapshots to keep' },
  { key: 'IGNORE_DOMAINS', type: 'string', default: 'localhost,127.0.0.1', description: 'Comma-separated hostnames to skip during capture' },
  { key: 'CLOUD_SYNC_MODE', type: 'select', options: ['local', 'remote'], default: 'local', description: 'Use built-in local JSON store or a remote API URL' },
  { key: 'CLOUD_SYNC_API_URL', type: 'string', default: 'http://localhost:3001/api/sync', description: 'Target API base URL for sync requests' },
  { key: 'CLOUD_SYNC_API_KEY', type: 'string', default: 'local-dev-key', description: 'API key sent as Bearer token when syncing' },
  { key: 'API_TOKEN', type: 'string', default: '', description: 'Optional shared secret; when set, /api requests must send it as a Bearer token' },
  { key: 'CORS_ORIGIN', type: 'string', default: '', description: 'Comma-separated allowed browser origins (empty = localhost dev origins only)' },
  { key: 'TRUST_PROXY', type: 'boolean', default: 'false', description: 'Trust X-Forwarded-* headers from upstream proxies (enable only behind a trusted proxy)' }
];

function parseDotEnv(content) {
  const result = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

function serializeDotEnv(envObj) {
  const lines = [
    '# WebSave environment configuration',
    '# Loaded once at server startup. Restart the server after editing.',
    ''
  ];
  const knownKeys = new Set(ENV_SCHEMA.map((item) => item.key));

  for (const item of ENV_SCHEMA) {
    lines.push(`# ${item.description}`);
    lines.push(`${item.key}=${envObj[item.key] ?? item.default}`);
    lines.push('');
  }

  for (const [k, v] of Object.entries(envObj)) {
    if (!knownKeys.has(k)) {
      lines.push(`${k}=${v}`);
    }
  }

  return lines.join('\n');
}

export class EnvManager {
  constructor(rootDir) {
    this.rootDir = rootDir;
    this.envPath = path.join(rootDir, '.env');
    this.examplePath = path.join(rootDir, '.env.example');
    this.values = {};
    this.lastUpdatedAt = new Date().toISOString();

    this.reload();

    if (!fs.existsSync(this.envPath)) {
      try {
        fs.writeFileSync(this.envPath, serializeDotEnv(this.values), 'utf8');
      } catch {
        // Ignore write failures (read-only filesystem)
      }
    }
  }

  reload() {
    const base = {};
    for (const item of ENV_SCHEMA) {
      base[item.key] = item.default;
    }

    if (fs.existsSync(this.examplePath)) {
      Object.assign(base, parseDotEnv(fs.readFileSync(this.examplePath, 'utf8')));
    }

    if (fs.existsSync(this.envPath)) {
      Object.assign(base, parseDotEnv(fs.readFileSync(this.envPath, 'utf8')));
    }

    // Deployment environment variables must win over local files. This keeps
    // a checked-in/staged .env from silently overriding production settings.
    for (const item of ENV_SCHEMA) {
      if (process.env[item.key] !== undefined) {
        base[item.key] = process.env[item.key];
      }
    }

    this.values = base;
    this.lastUpdatedAt = new Date().toISOString();
  }

  getTypedValues() {
    const typed = {};
    for (const item of ENV_SCHEMA) {
      const raw = this.values[item.key] ?? item.default;
      if (item.type === 'boolean') {
        typed[item.key] = String(raw).toLowerCase() === 'true';
      } else if (item.type === 'number') {
        const num = Number(raw);
        typed[item.key] = Number.isFinite(num) ? num : Number(item.default);
      } else {
        typed[item.key] = String(raw);
      }
    }
    for (const [k, v] of Object.entries(this.values)) {
      if (!(k in typed)) typed[k] = v;
    }
    return typed;
  }

  getPayload() {
    return {
      values: this.getTypedValues(),
      raw: { ...this.values },
      schema: ENV_SCHEMA,
      lastUpdatedAt: this.lastUpdatedAt
    };
  }

  close() {
    // No-op: nothing to clean up in load-once mode.
  }
}
