# WebSave

A local-first, open-source tab and session manager web application with **hot-swappable environment variables**, clean neutral UI, and zero proprietary branding.

## Features

- **Session Management**: Create, rename, search, filter, and organize saved sessions and automatic backups.
- **Auto-save and recovery**: Choose interval, tab-change, or combined triggers; recover snapshots from the last 24 hours.
- **Daily mode and Loved Links**: Keep an optional daily link list with visit counts and star links for later.
- **Global search**: Search every saved session by keyword, date, or domain.
- **Search History**: Log and filter search queries and reference links.
- **Loved Links**: Star/love important links across any session and access them in one place.
- **Local-First `.db` Persistence**: Stores sessions, tabs, search history, backups, sync data, and bookmarklet captures in a local SQLite `.db` file (`data/sessions.db` by default, hot-swappable via `DB_PATH`) using Node's built-in `node:sqlite`. Supports full JSON import/export.
- **Sync (Local or Remote)**: Built-in local JSON sync store (`data/sync-store.json`) or proxy to any custom remote API endpoint.
- **Advanced configuration**: Edit `.env` on disk or use the in-app advanced settings panel — changes stream live to the UI via Server-Sent Events (SSE) without restarting.
- **Browser Bookmarklet Capture**: Send any open webpage directly to your local session queue with one click.
- **PIN Lock**: Optional 4-digit PIN lock for local privacy.

## Quick Start

1. **Copy environment template** (optional — `.env` is auto-created from `.env.example` if missing):
   ```bash
   cp .env.example .env
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Run locally (development mode with Vite + hot-swappable API server)**:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Local API Server: `http://localhost:3001`

4. **Build & run in production mode**:
   ```bash
   npm run build
   npm start
   ```
   Then open `http://localhost:3001`.

## Hot-Swappable Environment Variables

You can modify `.env` in any text editor **or** use the **Advanced settings** page in the app. Changes take effect immediately:

| Variable | Default | Description |
| --- | --- | --- |
| `APP_NAME` | `Session Manager` | Display name in header and browser tab title |
| `APP_VERSION` | `1.0.0` | Version label |
| `PORT` | `3001` | Backend Express server port |
| `CLIENT_PORT` | `5173` | Vite dev server port |
| `DB_PATH` | `data/sessions.db` | Path to local SQLite `.db` file (hot-swappable) |
| `ENABLE_EXTERNAL_FAVICONS` | `false` | Fetch site favicons externally (`false` = 100% offline/local) |
| `ENABLE_SEARCH_HISTORY` | `true` | Toggle Search History view |
| `ENABLE_CLOUD_SYNC` | `true` | Enable sync and sync endpoints |
| `ENABLE_PIN_LOCK` | `true` | Toggle PIN Lock feature |
| `ENABLE_AUTO_SAVE` | `true` | Toggle Auto-Save feature |
| `AUTO_SAVE_INTERVAL_MINUTES` | `15` | Auto-save interval |
| `MAX_AUTOSAVE_SNAPSHOTS` | `50` | Max auto-saved snapshots |
| `IGNORE_DOMAINS` | `localhost,127.0.0.1` | Comma-separated hostnames to ignore |
| `CLOUD_SYNC_MODE` | `local` | `local` (JSON file store) or `remote` (custom URL) |
| `CLOUD_SYNC_API_URL` | `http://localhost:3001/api/sync` | Sync API base URL |
| `CLOUD_SYNC_API_KEY` | `local-dev-key` | Bearer token for remote sync |

## License

MIT — see [LICENSE](LICENSE).
