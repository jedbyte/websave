# WebSave — Current Functioning Features

This document describes what WebSave **actually does today**, based on the shipped code. It is the source of truth for the current product. (Anything not listed here is not implemented.)

WebSave is a **local-first workspace for saving, organizing, and reopening groups of web links**. It runs as a React web app backed by a small local Express server and an on-device SQLite database. Saved data lives on the machine.

---

## 1. Accounts, onboarding, and lock

- **Forced Get started.** The home page only offers **Get started** (there is no passwordless “Sign in”). Signing in without a PIN is not possible.
- **First Space setup.** Get started asks for a **first Space name** and lets the user optionally set a **PIN / password** (minimum 4 characters) and toggle the quick interactive tour.
- **PIN / password lock (optional).**
  - When set, logging out returns to the home page and the user must **sign in with the PIN** to re-enter.
  - When no PIN is set, the user re-enters through **Get started**.
  - The unlock is **per tab** (`sessionStorage`) and is cleared on logout.
- **Lock & Log out** appears in the sidebar and Settings when a PIN is enabled.

## 2. Workspace shell

- **Sidebar** (fixed to the viewport, does not move between sections):
  - Brand logo
  - Command launcher button
  - **New collection** button
  - **Spaces** list (switch, add, rename, delete)
  - **Workspace** navigation: Dashboard, Collections, Favorites, Recovery, Backups & Share, Passwords, Cookies & Groups, Settings
  - Bottom controls: **Sidebar color** picker, theme toggle (Dark/Light), **Quick tour**, **Log out**
- **Command launcher** (`Ctrl/⌘+K`): type to filter a list of commands, Spaces, and collections by name; `Enter` runs the highlighted item; `Esc` closes. This is a command launcher, **not** a full-text web search.
- **Responsive layout**: sidebar on desktop; a top bar with a menu button opens the sidebar as a drawer on mobile.
- **Light / dark theme** toggle, persisted across sessions.

## 3. Sidebar custom color

- A **Sidebar color** picker sits at the bottom of the sidebar.
- Choose from preset swatches (Default, Indigo, Sky, Emerald, Amber, Rose, Violet) or pick a **custom color**.
- **Reset** returns to the default sidebar surface.
- The choice is stored locally (`websave_sidebar_tint`) and applied through a CSS variable blended with the theme surface, so it stays readable in **both light and dark mode**.

## 4. Spaces (profiles)

- Isolated workspaces, each with a **name** and **color**.
- Every collection belongs to a Space; switching a Space scopes the collections and counts shown.
- Create, rename, and delete Spaces from the sidebar.
- Deleting a Space moves its collections to the default Space; the last remaining Space cannot be deleted.

## 5. Collections and tabs

- A **collection** is a named set of tabs (links).
- **Create** via the collection composer (name, notes, links, optional “favorite all”).
- **Add links** in multiple formats:
  - Raw URL (`https://example.com`)
  - `Title | URL`
  - Markdown (`[Title](https://example.com)`)
  - Drag-and-drop text/URLs
  - Bookmarklet capture (queued)
- **Tab / collection actions**:
  - Open all links
  - Add link(s)
  - Remove a link
  - Rename
  - Copy a direct collection link
  - Love / unlove a link
  - Delete (with confirm)
  - Deduplicate repeated URLs
  - Drag-reorder tabs (persists on save)
  - Multi-select (checkbox, shift-click range, select all) for bulk delete/export

## 6. Favorites

- Gathers every **starred (loved) link** across the current Space, with filter, open-all, and jump back to the source collection.

## 7. Recovery and auto-save

- The local server runs an **auto-save engine** on a fixed interval (`AUTO_SAVE_INTERVAL_MINUTES`).
- Keeps **one visible auto-save slot** (read-only) that is refreshed in the background.
- **Manual trigger**: “Save recovery snapshot now” in Settings, plus a manual autosave endpoint.
- **Recovery view** lists auto-save snapshots from the last 24 hours with restore-as-collection and recover-all actions.

## 8. Backups and sharing

- **Local JSON backups** (server-side): create, restore (merge/replace), download, delete.
- **Encrypted `.txt` backups** (primary portable format):
  - Encrypted in the browser with **AES-GCM 256**.
  - Key derived with **PBKDF2-SHA256 (150,000 iterations)** from password + random salt + account id.
  - Envelope embeds version, algorithm, KDF, iterations, salt, IV, ciphertext, and account.
  - Decrypt requires the same account/password pair.
- **Plain JSON export/import** is also supported (no password) and includes sessions (and the searches table for format compatibility).
- **Share bundles**: create/copy/revoke local share bundles from the Backups & Share view.

## 9. Passwords

- Per-Space password storage with add/edit/delete, scoped to the active Space.

## 10. Cookies and groups

- Per-Space cookie storage and cookie groups.
- Add/import/clear cookies, manage groups.
- Cookie and proxy data are stored locally and are **not** automatically applied to a browser.

## 11. Proxies

- Store proxy metadata (HTTP/HTTPS/SOCKS4/SOCKS5, host, port, credentials), attach proxies to Spaces, validate ports, and copy a proxy address.
- Proxies are metadata only; they do not route the browser’s own traffic.

## 12. Settings

- **Account lock (PIN / password)**: set, update, disable, and Lock & Log out.
- **Auto-save**: trigger preference, interval display, notification toggle, and “Save recovery snapshot now.”
- **Appearance**: theme (light/dark) and the sidebar color (also available in the sidebar).
- **Data & Privacy**: local-first storage, encrypted backups, no analytics.
- **Danger zone**: clear all local data (with confirm).
- **Advanced config**: not present in the UI. Configuration is read from the server’s static `.env` at startup; changing it requires editing `.env` and restarting the server.

## 13. Data storage and local API

- **Authoritative store**: SQLite `.db` file (default `data/sessions.db`) via the local Express server.
- **Browser metadata**: Spaces/profiles, view preferences, and navigation context in local storage.
- **Local API surface** (used by the frontend):
  - `GET /api/health`
  - `GET /api/security/context`
  - `GET/POST /api/sessions`, `PATCH/DELETE /api/sessions/:id`
  - `POST /api/sessions/:id/tabs`, `DELETE /api/sessions/:sessionId/tabs/:tabId`
  - `POST /api/sessions/:sessionId/tabs/:tabId/love`
  - `POST /api/daily/links`
  - `GET/POST /api/backups`, `POST /api/backups/:id/restore`, `DELETE /api/backups/:id`
  - `GET /api/export`, `POST /api/import`, `DELETE /api/data`
  - `POST /api/autosave/trigger`
  - `GET/POST/DELETE /api/sync/sessions`
  - `GET/POST /api/capture`, `GET /api/capture/pending`, `POST /api/capture/ack`

## 14. Capture methods

- **Quick save / composer** (paste links, choose new or existing collection).
- **Bookmarklet** that sends the current page to the local capture queue.
- **Captured-tabs banner / new-tab overlay** to save captured links.
- Captures respect `IGNORE_DOMAINS`.

## 15. Configuration (static)

- Loaded once at server startup from `.env` (auto-created from defaults if missing).
- Key values: `APP_NAME`, `APP_VERSION`, `PORT`, `DB_PATH`, `ENABLE_EXTERNAL_FAVICONS`, `ENABLE_DAILY_MODE`, `ENABLE_CLOUD_SYNC`, `ENABLE_PIN_LOCK`, `ENABLE_AUTO_SAVE`, `AUTO_SAVE_INTERVAL_MINUTES`, `MAX_AUTOSAVE_SNAPSHOTS`, `IGNORE_DOMAINS`, `CLOUD_SYNC_MODE`, `CLOUD_SYNC_API_URL`, `CLOUD_SYNC_API_KEY`.
- Changes require a **server restart** (no live/hot-swap, no in-app editor).

---

## What is intentionally NOT included

- **No global / full-text search** across all saved pages (only the command launcher and per-Space filtering).
- **No search-history log.**
- **No live / hot-swappable configuration** or in-app env editor.
- **No cloud dependency for recovery** — recovery is from local files.
- Profiles/proxies/cookies are **local metadata**, not separate browser processes.