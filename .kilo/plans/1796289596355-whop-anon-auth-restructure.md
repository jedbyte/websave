# Plan — Replace PIN with username/password (Firestore) auth + restructure Whop payments

## Goal
Remove the PIN system entirely. Auth becomes a username + password Firestore account (`users` collection, already in `src/lib/userStore.js`). The account is the source of truth for payment/subscription state. Whop collects the $20 via a **hosted checkout link** carrying `metadata={username}`; the `payment.succeeded` webhook writes `subscriptionStatus=active` to that user's Firestore doc via Firebase Admin SDK (free tier). A per-tab sessionStorage username auto-restores the session without re-typing the password.

## Decisions (confirmed)
- Payment: hosted Whop checkout link (accountId + planId) with `metadata.username`; no Whop User ID, no user token, no `/users/me`.
- Payment→account mapping: checkout `metadata.username` → webhook updates `users/{username}`.
- Webhook persistence: Firebase Admin SDK on the Express server (free), service account JSON in a Render env var.
- Session: per-tab `sessionStorage` username; Firestore holds username+passwordHash+payment status.
- PIN removed everywhere; only username + password.

## New flow
1. Landing → **Get started** (username, password, confirm, first Space name) → `createUser(...)` → set `sessionStorage.ws_user` → app.
2. Landing → **Sign in** (username, password) → `verifyUser(...)` → set `sessionStorage.ws_user` → app.
3. App open with `ws_user` → fetch `getUser(username)` → hydrate subscription.
4. Billing (free user) → "Subscribe with Whop" opens `https://whop.com/checkout/<planId>?metadata[username]=<username>` → poll `getUser(username)` until `subscriptionStatus==='active'` → success.
5. Webhook `payment.succeeded` → Admin SDK sets `users/{username}` active + plan + period end.
6. Log out → clear `sessionStorage.ws_user` → landing (local workspace data is untouched).

## Ordered tasks

### A. Auth core
1. `src/AuthGate.jsx`: replace PIN logic with username/password. Screens: `landing` | `signin` | `setup` | `app`. Init from `sessionStorage.ws_user`. `handleSignIn`→verifyUser; `handleSetupComplete`→createUser; `handleLogout`→clear `ws_user`. Remove `pinConfig`/`pinSecurity` imports.
2. New `src/components/SignInScreen.jsx` (username + password, show/hide, error). Delete `src/components/PinLockScreen.jsx` and `src/lib/pinSecurity.js`.
3. `src/components/GetStartedScreen.jsx`: collect username, password, confirm, Space name; validate (username regex, pw≥6, match); call `createUser({username,password})`; keep Space creation; **remove** PIN fields, `enableLock`, wipe-on-lock logic. `onComplete({username})`.
4. `src/App.jsx`: drop `pinEnabled`/`onUpdatePin` props; keep `onLogout`; pass `subscription`/`onSubscriptionChange` to `BillingView` (already). Read `ws_user` where username is needed.
5. `src/components/SettingsView.jsx`: remove PIN section (lines ~185–200) and `pinEnabled`/`onUpdatePin` props; keep Log out.
6. `src/components/Taskbar.jsx`: change "Lock & Log out" → "Log out"; drop `pinEnabled`.
7. `src/components/LandingPage.jsx`: replace PIN copy/buttons ("Sign in with PIN" → "Sign in"; remove PIN mentions).
8. `src/lib/features.js`: remove "Session pin lock" from FREE features.

### B. Subscription state
9. `src/context/SubscriptionContext.jsx`: replace server re-verify with Firestore `getUser(username)` using `sessionStorage.ws_user`; compute `isPro` from `subscriptionStatus==='active'` + `subscriptionCurrentPeriodEnd`. Keep localStorage cache.
10. `src/components/BillingView.jsx`:
   - Remove `whopUserId`, `retrieveUserId`, `fetchUserToken`, `userToken`, `WhopCheckout` import, `handleSignup` (account already exists).
   - `renderWelcome`: tier cards + "Subscribe with Whop — $20/mo".
   - Checkout: `window.open('https://whop.com/checkout/'+planId+'?metadata[username]='+encodeURIComponent(username))`; then poll `getUser(username)` (e.g., every 5s, stop on active or after N tries) → `setSubscription({...user,isPro:true})` → success.
   - `handleDisconnect`: `updateSubscriptionStatus(username,'free')` + `setSubscription(null)`.
   - Subscription shape: `{username, subscriptionStatus, subscriptionPlanId, subscriptionCurrentPeriodEnd, isPro}`.
   - Use `VITE_WHOP_ACCOUNT_ID` / `VITE_WHOP_PLAN_ID` (already).

### C. Server
11. `server/index.js`:
   - Lazy-init `firebase-admin` from `process.env.FIREBASE_SERVICE_ACCOUNT_JSON` (parse JSON; tolerate base64).
   - Webhook `payment.succeeded`: read `event.data.payment.metadata.username`; `admin.firestore().doc('users/'+username).set({subscriptionStatus:'active', subscriptionPlanId, subscriptionCurrentPeriodEnd, lastVerifiedAt, updatedAt}, {merge:true})`. Keep idempotency.
   - Remove `/api/whop/token` and `/api/whop/me` (unused). Leave `/api/whop/subscription` (harmless) or remove.
12. `render.yaml`: add `FIREBASE_SERVICE_ACCOUNT_JSON` (`sync:false`).
13. `server/whop.js`: remove now-unused `mintAccountScopedUserToken` (optional cleanup).

### D. Rules/config
14. `firestore.rules`: unchanged (Admin bypasses; client create/update already allowed). Note: `users` reads remain open + client-side SHA-256 (pre-existing, out of scope).

## Verification (implementation must confirm)
- Whop hosted checkout forwards `metadata.username` onto `payment.succeeded` (`payment.metadata.username`). If not, fall back to confirmation-code (out of scope unless it fails).
- Exact hosted checkout URL/metadata format (e.g., `?metadata[username]=`) per Whop docs.
- Service account JSON env var name/format on Render.

## Risks
- If Whop drops checkout metadata, mapping fails (fallback needed).
- Service account setup required (free) for webhook writes.
- Render free cold start delays first payment verification.
- Local workspace is shared per-device across accounts (local-first); acceptable.

## Validation
- `node --check server/index.js`; `npm run build`.
- Manual: create account → login → logout → login; subscribe → webhook updates Firestore → app shows Pro; disconnect → free.
- Confirm `/api/health` still 200; webhook returns 200.

## Deploy
- `vercel --prod` (frontend) + push to GitHub (Render auto-redeploy) + set `FIREBASE_SERVICE_ACCOUNT_JSON` on Render. `npm run firebase:deploy-rules` only if rules change.

---

# Addendum — Temporary sandbox mode (env-driven toggle)

## Goal
Run the whole payment flow against Whop **sandbox** (no real money) for testing, switchable via a single env var, then switch back to production without losing prod creds.

## Design: one toggle, separate creds
- Add `WHOP_MODE` (`prod` default | `sandbox`).
- Keep prod creds in existing `WHOP_*`; add parallel `WHOP_SANDBOX_*` vars.
- Derive API base, checkout host, account/plan ids, and webhook secret from `WHOP_MODE`.
- Client gets the checkout host from `/api/whop/config` at runtime (no rebuild to switch).

## Ordered tasks
1. `server/whop.js`
   - Replace constant `WHOP_API_BASE` with a function of mode:
     `sandbox → https://sandbox-api.whop.com/api/v1`, else `https://api.whop.com/api/v1`.
   - Make `getWhopConfig()` mode-aware: when `WHOP_MODE==='sandbox'`, read `WHOP_SANDBOX_API_KEY/ACCOUNT_ID/PLAN_ID/WEBHOOK_SECRET`; else existing `WHOP_*`. Return `isSandbox` and `checkoutHost` (`https://sandbox.whop.com` | `https://whop.com`).
   - `whopFetch` builds URL from the mode base.
2. `server/index.js` `/api/whop/config`: return `{ ok, accountId, planId, checkoutHost, sandbox }` using the mode-aware config.
3. `src/components/BillingView.jsx`: read `checkoutHost` from `/api/whop/config` (fallback `https://whop.com`) and build `${checkoutHost}/checkout/${planId}?metadata[username]=...` (replaces the hardcoded sandbox host).
4. `render.yaml`: add `WHOP_MODE` (default `prod`) and `WHOP_SANDBOX_API_KEY/ACCOUNT_ID/PLAN_ID/WEBHOOK_SECRET` (`sync:false`).

## How to get sandbox credentials (user steps)
1. Open https://sandbox.whop.com/dashboard/developer → create/choose an app → copy the **sandbox API key** and **account id** (`biz_...`).
2. Create a sandbox product/plan → copy the **sandbox plan id** (`plan_...`).
3. In the sandbox app, add a webhook pointing to `https://websave-api.onrender.com/api/whop/webhook` → copy the **sandbox webhook secret**.
4. Set on Render (websave-api → Environment): `WHOP_MODE=sandbox`, `WHOP_SANDBOX_API_KEY`, `WHOP_SANDBOX_ACCOUNT_ID`, `WHOP_SANDBOX_PLAN_ID`, `WHOP_SANDBOX_WEBHOOK_SECRET`. Save → Render restarts.
5. Test the full flow (signup → subscribe → sandbox pay → webhook → Pro).
6. Switch back: set `WHOP_MODE=prod` (prod `WHOP_*` untouched) → Render restarts.

## Notes / risks
- Exact Render env CLI syntax is permission-blocked here; use the Render dashboard or confirm `render services env` syntax.
- Sandbox plan id differs from prod; the toggle handles it.
- Webhook must be registered in the sandbox dashboard for the sandbox secret to validate.
- Render env changes restart the service (brief cold start).

## Validation
- `/api/whop/config` shows `sandbox:true` and `checkoutHost:https://sandbox.whop.com` in sandbox mode.
- Sandbox payment completes without real charge; webhook 200; Firestore user doc becomes active; app shows Pro.
- Toggle back to `prod` → config shows prod host and prod plan id.