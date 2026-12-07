# Whop Removal & Dodo Payments Migration Plan

## Overview
Remove all Whop integration, switch to Dodo Payments, fix taskbar responsive behavior (hamburger menu on small screens), clean up dead code, and add a dedicated billing screen accessible from the taskbar.

---

## 1. Remove All Whop Integration

### Frontend Files to Delete
- `src/components/WhopCheckout.jsx` - Whop Elements checkout component
- `src/lib/paymentPoll.js` - Whop payment polling utility (recently added)
- `src/lib/paymentVerify.js` - Whop payment verification (client-side)

### Frontend Files to Modify
- `src/components/BillingView.jsx` - Rewrite completely for Dodo Payments
- `src/components/ProGate.jsx` - Update upgrade flow to point to new billing screen
- `src/components/SettingsView.jsx` - Remove "Manage Billing" button, update ProGate fallback
- `src/components/LandingPage.jsx` - Update any Pro/upgrade references
- `src/context/SubscriptionContext.jsx` - Remove Whop-specific logic if any
- `src/lib/features.js` - Keep tiers, update any Whop-specific references

### Server Files to Delete
- `server/whop.js` - All Whop API client code

### Server Files to Modify
- `server/index.js` - Remove all `/api/whop/*` routes:
  - `GET /api/whop/config`
  - `GET /api/whop/verify/email/:email`
  - `POST /api/whop/webhook`
  - `GET /api/whop/subscription/:whopUserId`
  - Remove `activateUserFromPayment` function
  - Remove imports from `./whop.js`

### Configuration Files to Modify
- `render.yaml` - Remove all `WHOP_*` and `SANDBOX` env vars
- `vercel.json` - Keep as-is (only rewrites to Render API)
- `package.json` - Remove `@whop/elements` and `@whop/elements-react` dependencies

### Environment Variables to Remove (Render)
```
WHOP_API_KEY
WHOP_ACCOUNT_ID
WHOP_PLAN_ID
WHOP_WEBHOOK_SECRET
SANDBOX
WHOP_SANDBOX_API_KEY
WHOP_SANDBOX_ACCOUNT_ID
WHOP_SANDBOX_PLAN_ID
WHOP_SANDBOX_WEBHOOK_SECRET
```

---

## 2. Add Dodo Payments Integration

### New Frontend Files
- `src/lib/dodoPayments.js` - Dodo Payments client utilities
- `src/components/BillingView.jsx` - New dedicated billing screen (see section 5)

### New Server Files
- `server/dodoPayments.js` - Dodo Payments API client

### Server Routes to Add (`server/index.js`)
```
GET  /api/dodo/config           - Return Dodo public config (product ID, etc.)
POST /api/dodo/checkout         - Create checkout session, return URL
GET  /api/dodo/verify/:email    - Verify payment by email (manual)
POST /api/dodo/webhook          - Dodo webhook handler
GET  /api/dodo/subscription     - Get current user's subscription status
```

### Environment Variables to Add

**Vercel (Frontend):**
```
VITE_DODO_PRODUCT_ID          - Dodo product ID for Pro plan
VITE_DODO_CHECKOUT_URL        - Dodo checkout base URL (https://pay.dodopayments.com)
```

**Render (Backend):**
```
DODO_API_KEY                  - Dodo secret API key
DODO_PRODUCT_ID               - Dodo product ID for Pro plan
DODO_WEBHOOK_SECRET           - Dodo webhook signing secret
DODO_CHECKOUT_URL             - Dodo checkout base URL
FIREBASE_SERVICE_ACCOUNT_JSON - Keep for Firestore Admin SDK
```

### Dodo Payments Flow
1. User clicks "Upgrade to Pro" → calls `POST /api/dodo/checkout` with user email
2. Server creates Dodo checkout session with `metadata.email = user.email`
3. Redirect user to Dodo checkout URL
4. Dodo webhook (`payment.succeeded`) → find user by email → activate Pro in Firestore
5. Manual verify button calls `GET /api/dodo/verify/:email` as fallback

---

## 3. Fix Taskbar Responsive Behavior (Hamburger Menu)

### Current Behavior
- Horizontal scroll with custom scrollbar when items overflow
- Items shrink but never collapse

### Desired Behavior
- **Desktop (≥640px)**: Current horizontal pill layout
- **Mobile (<640px)**: Collapse secondary items into hamburger menu popover
  - Always visible: Search, Spaces (active view), Theme toggle
  - In hamburger: New Collection, Tour, Logout, dynamic nav items
  - Optional: User profile/avatar in hamburger

### Files to Modify
- `src/components/Taskbar.jsx` - Add hamburger menu state, conditional rendering
- `src/index.css` - Add mobile styles for hamburger button and popover

### Implementation Details
```jsx
// Taskbar.jsx additions
const [hamburgerOpen, setHamburgerOpen] = useState(false);

// Items that always show on mobile
const ALWAYS_VISIBLE = ['search', 'spaces', 'theme'];

// Items that go in hamburger on mobile
const HAMBURGER_ITEMS = ['newCollection', 'tour', ...navItems, 'logout'];
```

CSS:
```css
@media (max-width: 640px) {
  .taskbar-hamburger { display: inline-flex; }
  .taskbar-pill .hamburger-item { display: none; }
  .taskbar-popover { /* animate in from bottom */ }
}
```

---

## 4. Add Dedicated Billing Screen

### New Route
- Add `'billing'` to nav items in `src/App.jsx` or wherever nav is defined
- Accessible from taskbar (hamburger menu on mobile, direct on desktop)

### Billing Screen Features (`src/components/BillingView.jsx` rewrite)
- **Current Plan Status**: Free/Pro badge, renewal date if Pro
- **Upgrade Flow**: "Upgrade to Pro" button → Dodo checkout
- **Manage Subscription**: If Pro, show "Manage Subscription" (link to Dodo customer portal)
- **Payment History**: List recent payments (from Firestore)
- **Cancel Subscription**: If Pro, cancel at period end
- **Pro Features Preview**: Visual list of what Pro unlocks
- **FAQ/Help**: Common billing questions

### Navigation Updates
- Taskbar: Add "Billing" to nav items (shows in hamburger on mobile)
- SettingsView: Remove "Manage Billing" button
- ProGate: Update `onUpgrade` to navigate to billing screen
- LandingPage: Update "Get Started" to lead to signup then billing

---

## 5. Polish & Cleanup - Remove Dead Code

### Files to Delete (Dead/Unused)
- `src/components/WhopCheckout.jsx` ✓ (Whop removal)
- `src/lib/paymentPoll.js` ✓ (Whop removal)
- `src/lib/paymentVerify.js` ✓ (Whop removal)
- `server/whop.js` ✓ (Whop removal)

### Files to Audit for Dead Code
| File | What to Check |
|------|---------------|
| `src/lib/userStore.js` | Remove `getUsersByWhopUserId`, `getAllSubscribedUsers`, `getUserByEmail` if unused |
| `src/context/SubscriptionContext.jsx` | Remove any Whop-specific logic |
| `src/components/ProGate.jsx` | Simplify, remove compact mode if unused |
| `src/components/SettingsView.jsx` | Remove scheduled backups if not Pro feature, remove billing section |
| `server/index.js` | Remove unused imports, endpoints, auto-save if not used |
| `server/envManager.js` | Remove `ENABLE_PIN_LOCK` from schema (already done in client) |

### Dependencies to Remove
```json
// package.json - remove these
"@whop/elements": "^1.10.0",
"@whop/elements-react": "^1.10.0",
```

### CSS Cleanup
- Remove Whop-specific styles if any
- Consolidate taskbar CSS for new hamburger behavior
- Remove unused utility classes

### Firestore Rules Cleanup
- Already updated for UID-keyed users (done)
- Remove any Whop-specific field references

---

## 6. Add Payment Cues for Pro

### Visual Indicators
1. **Taskbar**: Crown icon badge on "Billing" nav item when not Pro
2. **ProGate**: Consistent styling across all Pro-gated features
3. **Landing Page**: Clear Pro value proposition
4. **Settings**: Pro badge on Pro-only settings
5. **Empty States**: "Unlock with Pro" in empty collection/search states
6. **Billing Screen**: Prominent upgrade CTA when Free

### Implementation
- Update `ProBadge` component for consistent usage
- Add `data-pro` attributes for CSS targeting
- Consider subtle animation on Pro CTAs

---

## 7. Vercel & Render Cleanup

### Vercel
- Remove all Whop-related env vars from Vercel dashboard
- Add Dodo env vars: `VITE_DODO_PRODUCT_ID`, `VITE_DODO_CHECKOUT_URL`
- Keep: `VITE_FIREBASE_*` vars
- Use `vercel env rm` CLI to bulk remove

### Render
- Remove all `WHOP_*` and `SANDBOX` env vars from Render dashboard
- Add Dodo env vars: `DODO_API_KEY`, `DODO_PRODUCT_ID`, `DODO_WEBHOOK_SECRET`, `DODO_CHECKOUT_URL`
- Keep: `FIREBASE_SERVICE_ACCOUNT_JSON`, `CORS_ORIGIN`, `API_TOKEN`, etc.
- Update `render.yaml` to reflect new env var schema

### CLI Commands
```bash
# Vercel - remove Whop vars
vercel env rm VITE_WHOP_PLAN_ID
vercel env rm VITE_WHOP_ACCOUNT_ID
# ... etc

# Vercel - add Dodo vars
vercel env add VITE_DODO_PRODUCT_ID
vercel env add VITE_DODO_CHECKOUT_URL

# Render - via dashboard or render.yaml update + redeploy
```

---

## 8. Validation Checklist

### Functional Testing
- [ ] Sign up → Free tier works
- [ ] Click "Upgrade to Pro" → Redirects to Dodo checkout
- [ ] Complete Dodo test payment → Webhook activates Pro
- [ ] Manual verify button works
- [ ] Pro features unlock (sidebar color, scheduled backups, etc.)
- [ ] Cancel subscription → Downgrades at period end
- [ ] Billing screen accessible from taskbar (desktop & mobile)
- [ ] Taskbar hamburger works on mobile (<640px)
- [ ] Taskbar horizontal scroll works on desktop (≥640px)
- [ ] Settings no longer has billing section
- [ ] No console errors
- [ ] Build passes without warnings

### Code Quality
- [ ] No unused imports
- [ ] No dead code (eslint/no-unused-vars clean)
- [ ] All Whop references removed
- [ ] Bundle size reduced (removed @whop packages)
- [ ] TypeScript/types clean (if applicable)

### Deployment
- [ ] Vercel deploy succeeds
- [ ] Render deploy succeeds
- [ ] Firestore rules deploy succeeds
- [ ] Dodo webhook receives events in production
- [ ] Environment variables set correctly on both platforms

---

## Implementation Order

1. **Phase 1: Whop Removal** (delete files, remove deps, clean server routes)
2. **Phase 2: Taskbar Hamburger** (UI fix, independent of payments)
3. **Phase 3: Dodo Payments Backend** (server routes, webhook, config)
4. **Phase 4: Dodo Payments Frontend** (BillingView rewrite, checkout flow)
5. **Phase 5: Dedicated Billing Screen** (nav integration, ProGate updates)
6. **Phase 6: Polish & Cleanup** (dead code removal, payment cues, CSS)
7. **Phase 7: Vercel/Render Env Cleanup** (CLI removal, new vars)
8. **Phase 8: Full Testing & Deploy**

---

## Open Questions

1. **Dodo Payments Account**: Do you have a Dodo Payments account set up with a product for "WebSave Pro"? Need product ID and API keys.

2. **Customer Portal**: Should "Manage Subscription" link to Dodo's hosted customer portal, or build a custom management UI?

3. **Trial Period**: Should Pro include a free trial? (Dodo supports trial periods)

4. **Pricing**: Keep $20/month or adjust?

5. **Mobile Breakpoint**: Is 640px the right breakpoint for hamburger menu, or should it match Tailwind's `sm` (640px) / `md` (768px)?

6. **Settings View**: Should "Scheduled Backups" and other Pro features be hidden entirely from Free users, or shown with ProGate?

7. **Analytics**: Any desire to add simple billing analytics (MRR, churn) in the billing screen?