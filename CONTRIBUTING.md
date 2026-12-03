# Contributing

Thank you for considering contributing to Open Session Manager!

## Getting Started

1. Fork the repository and clone it locally.
2. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the local development server (API + Vite):
   ```bash
   npm run dev
   ```

## Project Structure

- `server/` — Local Express server providing hot-swappable `.env` watching, SSE config updates, local sync storage, and bookmarklet tab capture.
- `src/` — React + Tailwind CSS frontend.
  - `src/context/` — Live environment variable context (`EnvContext.jsx`).
  - `src/db/` — Browser data wrapper (`sessionDb.js`) for sessions, search logs, and backups.
  - `src/components/` — Modular UI components following a neutral color palette (white background, blue primary buttons, green success/good states, red error/destructive states).

## Guidelines

- Keep the UI neutral and free of proprietary branding.
- Ensure all new configuration flags are documented in `.env.example` and supported by `server/envManager.js`.
- Run `npm run build` before submitting a pull request to verify production bundling succeeds.
