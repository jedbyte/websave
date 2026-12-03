# Agent Instructions

## Deploy after code edits
- ALWAYS deploy after making code edits, without waiting to be asked.
- This project is linked to Vercel (project `websave`). Deploy with:
  - `vercel --prod` (production)
- The Vercel deployment serves the static `dist/` build only. The Express API
  server (`server/index.js`) is not hosted on Vercel and must be run/restarted
  separately wherever it is deployed.
- If a change touches `firestore.rules`, also run `npm run firebase:deploy-rules`.

## Domain notes
- The user profile is **Account-specific**: `GET /users/{id}` (Retrieve User)
  takes an optional `account_id` query param; when set, the response returns
  the user's account-specific profile overrides for that account. `id` may be a
  `user_` ID, a username, or `me`; self-only fields (`email`, `balance`) are
  populated only for `me`. Our `/api/whop/me` passes `WHOP_ACCOUNT_ID`.
- Whop auth is account-scoped. Credentials (server-side only):
  - Account API key: server acts for your own account.
  - App API key: app acts for accounts that installed it.
  - Account-scoped user token: your users reach Whop without a Whop sign-in.
  - Account access token: short-lived account access, no user attached.