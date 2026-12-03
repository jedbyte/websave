# WebSave — How It Works

WebSave is a **local-first workspace for saving, organizing, and revisiting web sessions**. It runs as a web app backed by a small local server and an on-device SQLite database. Your data lives on your machine; the cloud is used only for sign-in, a write-only synced workspace, and **encrypted backup copies**.

This document explains the intended behavior, architecture, data model, flows, security model, deployment, and limitations.

---

## 1. What WebSave is

WebSave answers one question: *“Where did I put that page?”*

You collect links (tabs) into **sessions**, group sessions into **profiles**, and organize with **folders** and **tags**. A session can be reopened with one click, searched, starred, exported, or captured from the browser via a bookmarklet.

Key product promises:

- **Local-first.** All sessions, history, profiles, tags, proxies, cookies metadata, and activity logs are stored on the device.
- **Account as a name, not a data silo.** Firebase Auth identifies you; it does not hold your sessions.
- **Cloud copies.** Encrypted `.txt` backups can be stored in Firebase Firestore (free tier). Recovery is always from a local encrypted `.txt` file.
- **No permission-gated collection.** Security/activity capture uses only data available without prompts.

---

## 2. Design principles

1. **Local is the source of truth.** The server/SQLite database is authoritative. The cloud copy is a convenience, never a dependency.
2. **Encrypt before upload.** Backups are encrypted in the browser with a password-derived key before any network write.
3. **Local recovery.** There is no code path that restores a cloud backup; recovery is from the local encrypted `.txt`.
4. **Graceful degradation.** If Firebase is not configured, offline, or rules deny access, the app still works fully local.
5. **Web-first features.** Profiles, sync, sharing, proxy metadata, and web-tool preferences are managed directly in the browser.
6. **Consistent UI system.** One palette (brand blue, emerald, purple, rose, amber, slate), one set of primitives, one toast/undo system.

---

## 3. High-level architecture

```
┌──────────────────────────── Browser (React + Vite) ────────────────────────────┐
│  App shell (profiles, sessions, search, starred links, sync, proxies, security) │
│  Local metadata: profiles, folders, tags, cookies, activity log (localStorage)  │
│  Encrypted backup engine (WebCrypto AES-GCM + PBKDF2)                           │
│  Firebase SDK: Auth (identity), Firestore (cloud backups), Analytics (optional) │
└───────────────▲───────────────────────────────────────────────┬────────────────┘
                │ fetch /api/*                                   │ HTTPS (Firebase)
┌───────────────┴───────────────────────── Local server (Express) ┴───────────────┐
│  SQLite database (sessions, tabs, searches, backups, autosave, schema_meta)     │
│  Capture queue, import/export, autosave scheduler, sync stub, security context  │
└─────────────────────────────────────────────────────────────────────────────────┘
```

- **Frontend:** React 18, Vite, Tailwind, `lucide-react`. No router; navigation is `activeTab` state.
- **Local server:** Express + `better-sqlite3`. Serves `/api/*` and the built client.
- **Cloud:** Firebase JS SDK (free tier): Authentication, Cloud Firestore, Analytics.
- **No Cloud Functions, no paid services.**

---

## 4. Local-first data model

### 4.1 SQLite (authoritative)

| Table | Purpose |
|---|---|
| `sessions` | Saved sessions and the single autosave snapshot. Fields: `id`, `name`, `type` (`saved`/`autosaved`), `created_at`, `updated_at`. |
| `session_tabs` | Links inside a session. Fields: `id`, `session_id`, `title`, `url`, `fav_icon_url`, `loved`, `position`, `created_at`. |
| `search_logs` | Saved search queries. |
| `search_results` | Results attached to a search log. |
| `backups` | Local JSON backups created in Settings. |
| `autosave_state` | Single-slot autosave bookkeeping. |
| `schema_meta` | Schema version. |

Deletes are hard deletes. Undo is implemented in the UI by snapshotting affected objects in memory and re-creating them via existing endpoints (single-level, 8-second window).

### 4.2 Browser localStorage (metadata + UI state)

| Key | Purpose |
|---|---|
| `osm_profile_store` | Profiles, folders, proxies, per-profile cookies, per-session profile/tag mapping. |
| `osm_view_prefs` | Grid/list, sort, filters (versioned). |
| `osm_active_profile`, `osm_active_folder`, `osm_active_tag` | Persisted navigation context. |
| `osm_auth` | Cached Firebase identity (`uid`, `email`, expiry). |
| `osm_local_only` | “Continue locally” preference. |
| `osm_activity_log` | Ring buffer of security/activity events (max 200). |
| `osm_pin_config` | PIN lock configuration. |
| `osm_pin_unlocked` (sessionStorage) | Per-tab unlock state. |

### 4.3 Profile metadata shape

```js
{
  profiles: [{ id, name, color, folderId, tags: [], proxyId, createdAt }],
  folders:  [{ id, name }],
  proxies:  [{ id, name, protocol, host, port, username, password, createdAt }],
  sessionMeta: { [sessionId]: { profileId, tags: [] } },
  cookies: { [profileId]: [{ name, value, domain, path, expires, httpOnly, secure, sameSite }] }
}
```

Profiles are an **organizational layer** over sessions. A session without metadata belongs to the default profile.

---

## 5. Profiles, folders, tags

- **Profiles** are isolated workspaces in the UI. Each has a name, color, optional folder, optional proxy, and tags.
- **Folders** group profiles (e.g., by client or project).
- **Tags** can be applied to profiles and to individual sessions; the sidebar lists all tags and filters sessions.
- The sidebar profile switcher scopes **All/Saved/AutoSave** counts and quick-save targets to the active profile.
- Creating a session assigns it to the active profile.
- Deleting a profile moves its sessions to the default profile; the last remaining profile cannot be deleted.

> Profiles are web workspace groupings. Cookie data is represented as local JSON and is not used to create separate browser processes.

---

## 6. Sessions and tabs

A **session** is a named collection of **tabs** (links).

Supported input formats when creating/adding links:

- Raw URL: `https://example.com`
- Title + URL: `Example | https://example.com`
- Markdown: `[Example](https://example.com)`
- Drag-and-drop text/URLs
- Bookmarklet capture

Session card actions:

- Open all links
- Add link(s)
- Remove a link
- Rename
- Copy direct session link
- Love/unlove a link
- Delete (with confirm + undo)
- Deduplicate repeated URLs within the session
- Drag-reorder tabs (persists by re-saving the session)
- Multi-select (checkbox, shift-click range, select all) for bulk delete/export

**Autosave sessions** are read-only: no rename, add-link, remove-tab, delete, reorder, or dedupe. The app keeps exactly one visible autosave slot.

---

## 7. Capture methods

1. **Quick Save bar** — paste links and choose a new session or an existing saved session.
2. **New Session modal** — name, category, links, dedupe toggle, drag-drop, pending bookmarklet captures.
3. **Bookmarklets** (Settings):
   - **Send Tab** → `/api/capture` queue.
   - Captured pages are saved to the capture queue.
   - Non-blocking toast + CSP fallback that opens a small capture window.
4. **Captured-tabs banner** — appears app-wide when the queue is non-empty; save captured links as a new session.
5. **New-tab overlay** — a brief, non-intrusive bottom-left card whenever the app encounters new tabs (quick save, create, add-link, captures, import).

The bookmarklet origin uses the current page origin, so it works on a deployed domain.

---

## 8. Search history and starred links

- **Search History:** log a query + optional result URL; filter; open the query on the web; delete one or clear all (confirm).
- **Loved Links:** every starred tab across sessions, with filter, open-all, and jump back to sessions.

---

## 9. Backups and recovery

There are two independent backup mechanisms.

### 9.1 Local server backups (JSON)

Settings → Local Backups creates a JSON snapshot in SQLite. You can restore (merge), download, or delete it.

### 9.2 Encrypted `.txt` backups (primary recovery)

This is the recovery source of truth.

**Create:**

1. Collect `exportAllJson()` (sessions + searches), profile store, activity log, and a fresh security snapshot.
2. Encrypt with **AES-GCM 256** using a key derived via **PBKDF2-SHA256 (150,000 iterations)** from your password + a random salt + your account id.
3. Download `osm-backup-<account>-<date>.txt`.
4. If signed in and Firebase is configured, store the same encrypted text in Firestore (`websave_backups`).

**Restore:**

1. Choose the `.txt`.
2. Enter the password.
3. Decrypt (the account is embedded in the envelope, so the same account/password pair is required).
4. Import sessions/searches, restore profile metadata, then reload.

A plain JSON export can also be restored without a password.

### 9.3 Envelope format

```json
{
  "v": 1,
  "alg": "AES-GCM",
  "kdf": "PBKDF2-SHA256",
  "iter": 150000,
  "salt": "<base64>",
  "iv": "<base64>",
  "ct": "<base64>",
  "account": "<uid or local>"
}
```

---

## 10. Accounts and Firebase (free tier)

Firebase is used for:

- **Authentication:** email/password sign-in and sign-up, session persistence, token refresh.
- **Cloud Firestore:** auto-synced workspace documents and encrypted backup copies (free tier).
- **Analytics:** optional, initialized if supported.

Firebase is **not** used for Cloud Functions or paid services.

### Auth flow

1. If Firebase is configured and no session exists, the Auth screen appears.
2. Sign in/up, or choose **Continue locally**.
3. Auth state is cached; SDK `onAuthStateChanged` keeps it fresh.
4. Sign-out clears identity but never touches local data.

### Firestore rules (per user)

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /websave_workspaces/{userId} {
      allow write: if request.auth != null && request.auth.uid == userId;
      allow read: if false;
      allow delete: if false;
    }
    match /websave_backups/{backupId} {
      allow create: if request.auth != null
        && request.resource.data.uid == request.auth.uid;
      allow read, update: if request.auth != null
        && request.auth.uid == resource.data.uid;
      allow delete: if false;
    }
  }
}
```

### Configuration

The provided project config is embedded as a fallback. To override, use `.env.local`:

```
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=websave-site.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=websave-site
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_MEASUREMENT_ID=G-1DSG8JJB0E
```

Enable **Email/Password** in Authentication and add your deployed domain to Authorized domains. Restrict the API key to Identity Toolkit + Cloud Firestore.

---

## 11. Security and activity capture

The Security & Activity screen records, locally and without permission prompts:

- IP address and HTTP headers (from the local server)
- User-Agent
- Session expiry/timeout
- CSRF token (per request)
- MFA bypass state (`N/A — no MFA configured`)
- Personal data in cookies (cookie names only)
- Stored credentials (`None`)
- Payment information (`None`)
- Account recovery details (account email, or local-only)
- Geolocation (`Skipped (requires permission)`)
- Device fingerprint (canvas + UA hash)
- Activity log (ring buffer)

Actions: capture now, copy JSON, clear activity log. The snapshot is included in encrypted backups.

---

## 12. Proxies and web workspace features

The web UI stores proxy metadata (HTTP/HTTPS/SOCKS4/SOCKS5, credentials), attaches proxies to profiles, validates ports, and lets users copy a proxy address. It does not claim to route the browser's own traffic.

Sync, sharing, and web-tool preferences are available directly from the browser workspace.

---

## 13. Sync, sharing, and web tools

- **Sync across devices:** push and pull saved sessions through the configured sync store.
- **Share with team:** create local share bundles, copy them, and revoke them.
- **Web tools:** enable or disable the curated tool preferences for the current workspace.

---

## 14. Settings, environment, autosave, PIN

- **Settings & Backups:** encrypted backups, bookmarklets, autosave trigger, PIN lock, local JSON backups, danger zone (clear all local data with confirm + undo).
- **Advanced settings:** edit environment values live over SSE; apply/reset/discard. Changes apply without restart.
- **Auto-Save:** background snapshots of saved sessions every `AUTO_SAVE_INTERVAL_MINUTES`; one visible slot; manual “Update Latest Snapshot Now”.
- **PIN Lock:** optional 4-digit gate per tab session; bypassed on reload unless re-entered.

---

## 15. UI/UX conventions

- **Palette:** brand blue (primary), emerald (success), purple (autosave), rose (loved), amber (warnings), slate (neutrals).
- **Primitives:** `Button`, `IconButton`, `Input`, `TextArea`, `Select`, `Card`, `PageHeader`, `EmptyState`, `StatusBanner`, `ConfirmDialog`, `Toast`, `Skeleton`.
- **Radii/shadows:** cards `rounded-2xl`/`shadow-card`; inputs/buttons `rounded-lg`; chips `rounded-full`.
- **Feedback:** toasts for success/error; inline `StatusBanner` for form errors; confirm dialogs for destructive actions; single-level undo (8s).
- **Navigation:** sidebar grouped into Workspace and Tools; profile switcher; folders; tags.
- **Command palette:** `Ctrl/⌘+K` opens commands; `/` focuses search; `Esc` closes overlays/clears selection.
- **Responsive:** sidebar on larger screens; mobile layout with grids collapsing to one column.
- **Accessibility:** focus-visible rings, `aria-current`, labeled icon buttons, keyboard palette.

---

## 16. Local API surface (for reference)

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/health` | GET | Health + version |
| `/api/security/context` | GET | IP, headers, UA, CSRF token (read-only) |
| `/api/env` | GET/POST | Read/write `.env` schema |
| `/api/env/stream` | GET | SSE hot-swap stream |
| `/api/env/reset` | POST | Reset `.env` |
| `/api/sessions` | GET/POST | List/create (upsert) session |
| `/api/sessions/:id` | PATCH/DELETE | Rename/delete |
| `/api/sessions/:id/tabs` | POST | Add tabs |
| `/api/sessions/:id/tabs/:tabId` | PATCH/DELETE | Love/remove tab |
| `/api/searches` | GET/POST/DELETE | Search history |
| `/api/backup` | GET/POST | Local JSON backups |
| `/api/autosave` | GET/POST | Autosave snapshot/trigger |
| `/api/sync/sessions` | GET/POST/DELETE | Optional self-hosted sync stub |
| `/api/capture` | GET/POST | Bookmarklet capture queue |
| `/api/export` | GET | Export all JSON |
| `/api/import` | POST | Import JSON |

---

## 17. Deployment

1. Configure Firebase (Auth Email/Password, Firestore rules, authorized domain).
2. Set `VITE_FIREBASE_*` in `.env.local` (or rely on fallback).
3. Build: `npm run build`.
4. Run the local server: `npm run dev` (dev) or `node server/index.js` (prod).
5. Serve behind HTTPS so WebCrypto and clipboard work.
6. Restrict the Firebase API key; keep workspace and backup documents owner-scoped.

---

## 18. Guarantees and failure modes

| Situation | Behavior |
|---|---|
| Firebase not configured / offline | Local-only mode; no auth gate; encrypted `.txt` works. |
| Firestore rules deny / quota exceeded | Local `.txt` is saved; UI reports cloud copy failed. |
| Wrong password on restore | Friendly error; no data loss. |
| Malformed backup | Rejected with a clear message. |
| Token refresh fails | Signed-out state; local data untouched. |
| Analytics blocked | No-op. |
| Render error | Error boundary shows reload/retry instead of a blank screen. |

---

## 19. Limitations

- Profiles/proxies/cookies are web workspace metadata and local JSON.
- Cloud copies are a convenience; recovery is from the local encrypted `.txt`.
- Undo is in-memory and single-level.
- Reorder/dedupe re-save the session and update `updated_at`.
- Geolocation is never collected without permission (currently skipped).
- No Cloud Functions or paid services.

---

## 20. Roadmap

- Browser-based session management improvements.
- Encrypted sync relay and hosted share links.
- Expanded web-tool integrations.
- Optional password reset / email verification.
- Optional cloud restore UI for readable backup documents.

---

## 21. Glossary

- **Session:** named set of tabs.
- **Profile:** isolated workspace grouping sessions.
- **Autosave:** single-slot background snapshot (read-only).
- **Envelope:** encrypted backup file format.
- **Cloud copy:** app can store encrypted backups in Firestore; recovery is from the local `.txt`.
- **Web workspace:** browser-based profiles, sessions, sync, sharing, and preferences.
