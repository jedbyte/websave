import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import express from 'express';
import cors from 'cors';
import admin from 'firebase-admin';
import { EnvManager } from './envManager.js';
import { LocalDatabase } from './database.js';
import {
  createCheckoutSession,
  getSubscriptionByEmail,
  verifyWebhookSignature,
  cancelSubscription,
  getDodoConfig,
  assertDodoConfigured
} from './dodoPayments.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const envManager = new EnvManager(rootDir);
const db = new LocalDatabase(rootDir, envManager.getTypedValues().DB_PATH);

// Lazily initialize the Firebase Admin SDK (free tier) so the Dodo webhook can
// write subscription state to Firestore. Credentials come from the
// FIREBASE_SERVICE_ACCOUNT_JSON env var (raw JSON or base64-encoded JSON).
let adminDb = null;
function getAdminDb() {
  if (adminDb) return adminDb;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not set');
  let json = raw;
  try {
    json = Buffer.from(raw, 'base64').toString('utf8');
  } catch {
    // Not base64 — use as-is.
  }
  const serviceAccount = JSON.parse(json);
  if (!admin.apps.length) {
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  }
  adminDb = admin.firestore();
  return adminDb;
}

const app = express();

// Only trust proxy headers when explicitly enabled (prevents IP spoofing via
// client-supplied X-Forwarded-* headers on a directly exposed server).
app.set('trust proxy', envManager.getTypedValues().TRUST_PROXY === true);

// Restrict cross-origin browser access to an explicit allowlist. Requests with
// no Origin header (same-origin navigation, server-to-server, curl) are allowed.
const DEFAULT_CORS_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3001',
  'http://127.0.0.1:3001'
];
const configuredOrigins = String(envManager.getTypedValues().CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
const allowedOrigins = new Set(configuredOrigins.length > 0 ? configuredOrigins : DEFAULT_CORS_ORIGINS);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) return callback(null, true);
      return callback(null, false);
    }
  })
);

// Baseline security headers (no CSP to avoid breaking the Vite/Google-fonts
// frontend; add a tailored CSP at the edge if required).
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production' && envManager.getTypedValues().TRUST_PROXY === true) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// Optional shared-secret gate: when API_TOKEN is configured, every /api request
// must present it as a Bearer token. Empty token keeps the local server open.
const apiToken = String(envManager.getTypedValues().API_TOKEN || '');
app.use('/api', (req, res, next) => {
  if (!apiToken) return next();
  if (req.path === '/health') return next();
  const header = req.headers.authorization || '';
  const presented = header.startsWith('Bearer ') ? header.slice(7) : '';
  // Avoid a direct string comparison for shared secrets. Keep the token length
  // check separate because timingSafeEqual requires equal-sized buffers.
  const expected = Buffer.from(apiToken);
  const actual = Buffer.from(presented);
  if (actual.length === expected.length && timingSafeEqual(actual, expected)) return next();
  return res.status(401).json({ ok: false, error: 'Unauthorized' });
});

// CORS controls whether a browser can read a response, not whether it can send
// a form request. Reject cross-origin state changes while preserving local
// bookmarklets and server-to-server clients that do not send an Origin header.
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
app.use('/api', (req, res, next) => {
  const origin = req.get('origin');
  if (SAFE_METHODS.has(req.method) || !origin || allowedOrigins.has(origin)) return next();
  return res.status(403).json({ ok: false, error: 'Cross-origin request rejected' });
});

app.use(express.json({
  limit: '20mb'
}));

// Capture raw body for webhook signature verification (must be before express.json for webhook route)
app.use('/api/dodo/webhook', express.raw({ type: 'application/json' }));
app.use('/api/dodo/webhook', (req, res, next) => {
  // Raw body already parsed by express.raw, make it available as string
  if (req.body && Buffer.isBuffer(req.body)) {
    req.rawBody = req.body.toString('utf8');
  }
  next();
});

// Health check
app.get('/api/health', (_req, res) => {
  const { values } = envManager.getPayload();
  res.json({
    ok: true,
    appName: values.APP_NAME,
    version: values.APP_VERSION,
    timestamp: new Date().toISOString()
  });
});

// Read-only security/session context (no permission-gated data)
app.get('/api/security/context', (req, res) => {
  const headers = req.headers || {};
  res.json({
    ok: true,
    ip: req.ip || req.socket?.remoteAddress || '',
    userAgent: headers['user-agent'] || '',
    headers: {
      host: headers['host'] || '',
      'user-agent': headers['user-agent'] || '',
      accept: headers['accept'] || '',
      'accept-language': headers['accept-language'] || '',
      'accept-encoding': headers['accept-encoding'] || '',
      referer: headers['referer'] || '',
      origin: headers['origin'] || ''
    },
    csrfToken: randomUUID(),
    timestamp: new Date().toISOString()
  });
});

// --- Local SQLite (.db) Sessions & Tabs API ---
app.get('/api/sessions', (_req, res) => {
  res.json({ ok: true, sessions: db.getAllSessions() });
});

app.post('/api/sessions', (req, res) => {
  try {
    const saved = db.saveSession(req.body || {});
    res.json({ ok: true, session: saved });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.patch('/api/sessions/:id', (req, res) => {
  try {
    const updated = db.renameSession(req.params.id, req.body?.name || '');
    res.json({ ok: true, session: updated });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.delete('/api/sessions/:id', (req, res) => {
  db.deleteSession(req.params.id);
  res.json({ ok: true });
});

app.post('/api/sessions/:sessionId/tabs/:tabId/love', (req, res) => {
  const updated = db.toggleTabLoved(req.params.sessionId, req.params.tabId);
  res.json({ ok: true, session: updated });
});

app.post('/api/sessions/:id/tabs', (req, res) => {
  try {
    const tabs = Array.isArray(req.body?.tabs) ? req.body.tabs : [req.body];
    const updated = db.addTabsToSession(req.params.id, tabs);
    res.json({ ok: true, session: updated });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.delete('/api/sessions/:sessionId/tabs/:tabId', (req, res) => {
  try {
    const updated = db.removeTabFromSession(req.params.sessionId, req.params.tabId);
    res.json({ ok: true, session: updated });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/daily/links', (req, res) => {
  if (!envManager.getTypedValues().ENABLE_DAILY_MODE) return res.status(403).json({ ok: false, error: 'Daily mode is disabled' });
  try {
    const { tabs, dayKey } = req.body || {};
    res.json({ ok: true, session: db.addLinksToDaily(tabs, dayKey) });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

// --- Backups API ---
app.get('/api/backups', (_req, res) => {
  res.json({ ok: true, backups: db.getAllBackups() });
});

app.post('/api/backups', (req, res) => {
  try {
    const backup = db.createBackup(req.body?.label || '');
    res.json({ ok: true, backup });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/backups/:id/restore', (req, res) => {
  try {
    const result = db.restoreBackup(req.params.id);
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(404).json({ ok: false, error: err.message });
  }
});

app.delete('/api/backups/:id', (req, res) => {
  db.deleteBackup(req.params.id);
  res.json({ ok: true });
});

// --- Export / Import / Reset ---
app.get('/api/export', (_req, res) => {
  res.json(db.exportAllJson());
});

// Manual AutoSave trigger
app.post('/api/autosave/trigger', (req, res) => {
  try {
    const label = req.body?.label || '';
    const snap = db.createAutoSaveSnapshot(label);
    if (!snap) {
      return res.json({ ok: true, message: 'No saved sessions to snapshot.' });
    }
    const trimmed = db.trimAutosavedSnapshots(50);
    return res.json({ ok: true, snapshot: snap, trimmed });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/import', (req, res) => {
  try {
    const result = req.query.replace === 'true'
      ? db.replaceWorkspaceData(req.body)
      : db.importJsonData(req.body);
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.delete('/api/data', (_req, res) => {
  db.clearAllData();
  res.json({ ok: true });
});

// --- Sync endpoints (local store or remote API) ---
app.get('/api/sync/sessions', async (_req, res) => {
  const { values } = envManager.getPayload();
  if (!values.ENABLE_CLOUD_SYNC) {
    return res.status(403).json({ ok: false, error: 'Sync is disabled via ENABLE_CLOUD_SYNC=false' });
  }

  if (values.CLOUD_SYNC_MODE === 'remote' && values.CLOUD_SYNC_API_URL) {
    try {
      const response = await fetch(`${values.CLOUD_SYNC_API_URL.replace(/\/$/, '')}/sessions`, {
        headers: {
          Authorization: `Bearer ${values.CLOUD_SYNC_API_KEY}`
        }
      });
      const data = await response.json();
      return res.status(response.status).json(data);
    } catch (err) {
      return res.status(502).json({ ok: false, error: `Remote sync failed: ${err.message}` });
    }
  }

  const store = db.getSyncSessions();
  return res.json({ ok: true, mode: 'local', ...store });
});

app.post('/api/sync/sessions', async (req, res) => {
  const { values } = envManager.getPayload();
  if (!values.ENABLE_CLOUD_SYNC) {
    return res.status(403).json({ ok: false, error: 'Sync is disabled via ENABLE_CLOUD_SYNC=false' });
  }

  const sessions = Array.isArray(req.body?.sessions) ? req.body.sessions : [];

  if (values.CLOUD_SYNC_MODE === 'remote' && values.CLOUD_SYNC_API_URL) {
    try {
      const response = await fetch(`${values.CLOUD_SYNC_API_URL.replace(/\/$/, '')}/sessions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${values.CLOUD_SYNC_API_KEY}`
        },
        body: JSON.stringify({ sessions })
      });
      const data = await response.json();
      return res.status(response.status).json(data);
    } catch (err) {
      return res.status(502).json({ ok: false, error: `Remote sync failed: ${err.message}` });
    }
  }

  const updated = db.upsertSyncSessions(sessions);
  return res.json({ ok: true, mode: 'local', ...updated });
});

app.delete('/api/sync/sessions/:id', async (req, res) => {
  const { values } = envManager.getPayload();
  if (!values.ENABLE_CLOUD_SYNC) {
    return res.status(403).json({ ok: false, error: 'Sync is disabled via ENABLE_CLOUD_SYNC=false' });
  }

  if (values.CLOUD_SYNC_MODE === 'remote' && values.CLOUD_SYNC_API_URL) {
    try {
      const response = await fetch(
        `${values.CLOUD_SYNC_API_URL.replace(/\/$/, '')}/sessions/${encodeURIComponent(req.params.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${values.CLOUD_SYNC_API_KEY}` }
        }
      );
      const data = await response.json();
      return res.status(response.status).json(data);
    } catch (err) {
      return res.status(502).json({ ok: false, error: `Remote sync failed: ${err.message}` });
    }
  }

  const updated = db.deleteSyncSession(req.params.id);
  return res.json({ ok: true, mode: 'local', ...updated });
});

// --- Bookmarklet / External Tab Capture (in .db) ---
function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function processCapture(url, title, mode = 'queue') {
  const normalizedUrl = typeof url === 'string' ? url.trim() : '';
  try {
    const parsedUrl = new URL(normalizedUrl);
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error('Unsupported protocol');
  } catch {
    throw Object.assign(new Error('Capture URL must be a valid HTTP or HTTPS address'), { status: 400 });
  }
  const safeTitle = typeof title === 'string' ? title.slice(0, 500) : '';
  const ignoreDomains = String(envManager.getTypedValues().IGNORE_DOMAINS || '')
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);

  if (ignoreDomains.length > 0) {
    try {
      const hostname = new URL(normalizedUrl).hostname.toLowerCase();
      if (ignoreDomains.some((d) => hostname === d || hostname.endsWith(`.${d}`))) {
        return { ok: true, ignored: true, reason: 'Domain is in IGNORE_DOMAINS list' };
      }
    } catch {
      // Invalid URL — let it fall through
    }
  }

  if (mode === 'daily' && envManager.getTypedValues().ENABLE_DAILY_MODE) {
    return { ok: true, mode: 'daily', session: db.addLinksToDaily([{ url: normalizedUrl, title: safeTitle || normalizedUrl }]) };
  }

  const item = db.addCapture({ url: normalizedUrl, title: safeTitle });
  return { ok: true, mode: 'queue', item };
}

app.post('/api/capture', (req, res) => {
  const { url, title, mode } = req.body || {};
  if (!url || typeof url !== 'string') {
    return res.status(400).json({ ok: false, error: 'Missing valid url' });
  }
  try {
    return res.json(processCapture(url, title, mode));
  } catch (err) {
    return res.status(err.status || 400).json({ ok: false, error: err.message });
  }
});

app.get('/api/capture', (req, res) => {
  const { url, title, mode } = req.query || {};
  if (!url || typeof url !== 'string') {
    return res.status(400).send('<html><body>Missing url</body></html>');
  }
  let result;
  try {
    result = processCapture(url, title, mode);
  } catch (err) {
    return res.status(err.status || 400).send(`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Capture failed</title><body><p>${escapeHtml(err.message)}</p></body></html>`);
  }
  const appName = escapeHtml(envManager.getTypedValues().APP_NAME || 'Session Manager');
  const msg = result.ignored
    ? `Skipped (${escapeHtml(result.reason)})`
    : `Captured for ${appName}`;

  return res.send(`<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${appName}</title>
<style>body{font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#f8fafc;color:#0f172a;}
.card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:20px 28px;text-align:center;box-shadow:0 4px 16px rgba(0,0,0,.06);}
.ok{color:#16a34a;font-weight:600;margin-bottom:6px;font-size:16px;}</style></head>
<body><div class="card"><div class="ok">${msg}</div><div style="font-size:13px;color:#64748b">Closing automatically…</div></div>
<script>setTimeout(function(){window.close()},900);</script></body></html>`);
});

app.get('/api/capture/pending', (_req, res) => {
  res.json({ ok: true, items: db.getPendingCaptures() });
});

app.post('/api/capture/ack', (req, res) => {
  db.ackCaptures(req.body?.ids);
  res.json({ ok: true });
});

// --- Dodo Payments API ---
// Public Dodo config for the frontend (product ID, checkout URL).
app.get('/api/dodo/config', (_req, res) => {
  try {
    const cfg = getDodoConfig();
    res.json({
      ok: true,
      productId: cfg.productId || null,
      checkoutUrl: cfg.checkoutUrl
    });
  } catch (err) {
    res.json({ ok: false, error: err.message });
  }
});

// Create a Dodo checkout session for the current user.
app.post('/api/dodo/checkout', async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ ok: false, error: 'Missing email' });
    }
    const session = await createCheckoutSession(email.trim().toLowerCase());
    if (!session?.url) {
      return res.status(500).json({ ok: false, error: 'Failed to create checkout session' });
    }
    res.json({ ok: true, checkoutUrl: session.url, sessionId: session.id });
  } catch (err) {
    console.error('[dodo] Checkout creation failed:', err.message);
    res.status(500).json({ ok: false, error: 'Checkout creation failed' });
  }
});

// Manual verification: check if a payment succeeded for the given email.
app.get('/api/dodo/verify/:email', async (req, res) => {
  try {
    const email = String(req.params.email || '').toLowerCase();
    if (!email) return res.status(400).json({ ok: false, error: 'Missing email' });
    const subscription = await getSubscriptionByEmail(email);
    if (!subscription) {
      return res.json({ ok: true, active: false });
    }
    const isActive = subscription.status === 'active' || subscription.status === 'trialing';
    if (isActive) {
      // Activate Pro in Firestore
      const adminDb = getAdminDb();
      const usersRef = adminDb.collection('users');
      const snapshot = await usersRef.where('email', '==', email).limit(1).get();
      if (!snapshot.empty) {
        const userDoc = snapshot.docs[0];
        const periodEnd = subscription.current_period_end || subscription.trial_end || null;
        await userDoc.ref.set({
          subscriptionStatus: 'active',
          subscriptionPlanId: subscription.product_id || null,
          subscriptionCurrentPeriodEnd: periodEnd,
          dodoSubscriptionId: subscription.id || null,
          lastVerifiedAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
        console.log('[dodo] Activated Pro for', email, 'subscription', subscription.id);
      }
    }
    res.json({ ok: true, active: isActive });
  } catch (err) {
    console.error('[dodo] Verification failed:', err.message);
    res.status(500).json({ ok: false, error: 'Verification failed' });
  }
});

// Dodo webhook endpoint for payment.succeeded and other events
app.post('/api/dodo/webhook', async (req, res) => {
  try {
    const config = assertDodoConfigured();
    const signature = req.headers['dodo-signature'] || req.headers['x-dodo-signature'];
    const payload = req.rawBody;
    if (!payload) {
      return res.status(400).json({ ok: false, error: 'Missing raw webhook payload' });
    }

    if (!signature) {
      return res.status(400).json({ ok: false, error: 'Missing Dodo signature header' });
    }

    const isValid = verifyWebhookSignature(payload, signature, config.webhookSecret);
    if (!isValid) {
      console.warn('[dodo] Invalid webhook signature');
      return res.status(401).json({ ok: false, error: 'Invalid signature' });
    }

    const event = JSON.parse(payload);

    // Idempotency: use event ID to prevent duplicate processing
    const eventId = event.id || event.event_id;
    if (eventId) {
      const processedKey = `dodo_processed_${eventId}`;
      if (global[processedKey]) {
        return res.json({ ok: true, duplicate: true });
      }
      global[processedKey] = true;
      // Cleanup old keys periodically (simple in-memory approach)
      if (Object.keys(global).filter(k => k.startsWith('dodo_processed_')).length > 1000) {
        for (const k of Object.keys(global)) {
          if (k.startsWith('dodo_processed_')) delete global[k];
        }
      }
    }

    if (event.type === 'payment.succeeded' || event.type === 'subscription.created' || event.type === 'subscription.updated') {
      const subscription = event.data?.subscription || event.data?.payment?.subscription;
      const email = subscription?.metadata?.email || subscription?.customer?.email;
      if (subscription && email) {
        const adminDb = getAdminDb();
        const usersRef = adminDb.collection('users');
        const snapshot = await usersRef.where('email', '==', email.toLowerCase()).limit(1).get();
        if (!snapshot.empty) {
          const userDoc = snapshot.docs[0];
          const periodEnd = subscription.current_period_end || subscription.trial_end || null;
          await userDoc.ref.set({
            subscriptionStatus: 'active',
            subscriptionPlanId: subscription.product_id || null,
            subscriptionCurrentPeriodEnd: periodEnd,
            dodoSubscriptionId: subscription.id || null,
            lastVerifiedAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          }, { merge: true });
          console.log('[dodo] Activated/Updated Pro for', email, 'subscription', subscription.id);
        } else {
          console.warn('[dodo] No user found with email:', email);
        }
      } else {
        console.warn('[dodo] Event missing subscription or email metadata');
      }
    } else if (event.type === 'subscription.cancelled' || event.type === 'payment.refunded') {
      const subscription = event.data?.subscription;
      const email = subscription?.metadata?.email || subscription?.customer?.email;
      if (subscription && email) {
        const adminDb = getAdminDb();
        const usersRef = adminDb.collection('users');
        const snapshot = await usersRef.where('email', '==', email.toLowerCase()).limit(1).get();
        if (!snapshot.empty) {
          const userDoc = snapshot.docs[0];
          await userDoc.ref.set({
            subscriptionStatus: 'cancelled',
            subscriptionPlanId: null,
            subscriptionCurrentPeriodEnd: null,
            dodoSubscriptionId: null,
            lastVerifiedAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          }, { merge: true });
          console.log('[dodo] Cancelled Pro for', email);
        }
      }
    }

    res.json({ ok: true });
  } catch (err) {
    console.error('[dodo] Webhook handling failed:', err.message);
    res.status(500).json({ ok: false, error: 'Webhook processing failed' });
  }
});

// Get current user's subscription status
app.get('/api/dodo/subscription', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ ok: false, error: 'Missing authorization' });
    }
    // For now, return a placeholder - the frontend will use the subscription from context
    res.json({ ok: true, hasActiveSubscription: false });
  } catch (err) {
    console.error('[dodo] Subscription check error:', err.message);
    res.status(500).json({ ok: false, error: 'Subscription check failed' });
  }
});

// Serve built production frontend if dist/ exists
const distDir = path.join(rootDir, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const port = Number(process.env.PORT || envManager.getTypedValues().PORT || 3001);
const host = process.env.HOST || (process.env.NODE_ENV === 'production' || process.env.RENDER ? '0.0.0.0' : envManager.getTypedValues().HOST || '127.0.0.1');
const server = app.listen(port, host, () => {
  console.log(`[server] Running at http://${host}:${port}`);
  console.log(`[db] Storing data in ${db.currentDbPath}`);
});

// --- Auto-Save Engine ---
let autoSaveTimer = null;

function scheduleAutoSave() {
  if (autoSaveTimer) {
    clearInterval(autoSaveTimer);
    autoSaveTimer = null;
  }
  const { values } = envManager.getPayload();
  if (!values.ENABLE_AUTO_SAVE) return;

  const intervalMs = Math.max(1, Number(values.AUTO_SAVE_INTERVAL_MINUTES) || 15) * 60 * 1000;
  const maxSnapshots = Math.max(1, Number(values.MAX_AUTOSAVE_SNAPSHOTS) || 50);

  autoSaveTimer = setInterval(() => {
    try {
      const { values: currentValues } = envManager.getPayload();
      if (!currentValues.ENABLE_AUTO_SAVE) return;
      const snap = db.createAutoSaveSnapshot();
      if (snap) {
        const trimmed = db.trimAutosavedSnapshots(maxSnapshots);
        console.log(`[autosave] Updated snapshot "${snap.name}". Trimmed ${trimmed} old snapshot(s).`);
      }
    } catch (err) {
      console.error('[autosave] Error during auto-save:', err.message);
    }
  }, intervalMs);

  console.log(`[autosave] Scheduled every ${Number(values.AUTO_SAVE_INTERVAL_MINUTES) || 15} min(s).`);
}

// Start the auto-save engine
scheduleAutoSave();

function shutdown() {
  if (autoSaveTimer) clearInterval(autoSaveTimer);
  envManager.close();
  db.close();
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
