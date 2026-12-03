# WebSave — Production Product, UX, and Design Specification

## Design prompt

Design and build **WebSave**, a polished, fully web-based session-management product for people who want to save, organize, recover, search, sync, and share groups of browser tabs. It is a website, not a browser extension or desktop application. Do not mention desktop profiles, local SQLite, extensions, Web tools, analytics, telemetry, or technical infrastructure in the customer-facing product UI.

The experience should feel calm, trustworthy, and immediately understandable without onboarding. A user should be able to answer these questions at a glance:

1. What sessions do I have?
2. What profile am I working in?
3. How do I save, open, find, restore, or share a session?
4. What is stored locally versus synced to my account?

Use a clean, light, professional workspace UI with a left navigation rail, generous whitespace, compact cards, meaningful empty states, and plain-language actions. Avoid dashboards stuffed with controls, decorative badges, redundant helper text, technical jargon, “Web tools” sections, and tutorial-like prose. Every control must have a clear outcome.

## Product definition

WebSave helps users preserve browsing context as named sessions. A session contains one or more saved URLs, optional notes, dates, and a profile association. Users can open links from any saved session, find a link across all sessions, recover recent snapshots, move their workspace to another device through their account, and selectively share a portable bundle.

## Landing page

The landing page should communicate the product in seconds: WebSave saves groups of websites so people can return to them later, recover recent work, and continue on another device. It should be visually calm, product-led, and free of inflated claims.

### Header

- WebSave wordmark at left
- Navigation: Features, How it works, Privacy
- Right-side actions: Sign in and primary **Get started**
- On small screens, use a compact menu with the same actions

### Hero

- Eyebrow: **Save the web you need**
- Headline: **Keep every useful tab within reach.**
- Supporting copy: “Save groups of websites, find them later, and pick up where you left off on any signed-in device.”
- Primary CTA: **Get started free**
- Secondary CTA: **See how it works**
- Beside or below the copy, show a realistic WebSave product preview: a clean session list, a profile picker, and a compact recovery card. It should look like a working interface, not an abstract browser illustration.
- Small reassurance beneath CTAs: “No tracking. Your workspace stays private.”

### Feature section

Use a simple three-column grid with practical outcomes:

| Feature | Message | Visual cue |
| --- | --- | --- |
| Save sessions | Group websites under a name and return when you are ready. | Session card with link count |
| Find anything | Search saved URLs by keyword, date, or domain. | Search result row |
| Continue anywhere | Sign in and restore your workspace on another device. | Two-device sync illustration |

Follow with a second, quieter feature row:

- **Recovery when it matters:** Recent snapshots are separate from saved sessions.
- **Profiles that stay organized:** Keep workstreams, folders, cookies, and proxy settings together.
- **Share only what you choose:** Create a bundle containing selected sessions and optional profile settings.

### How it works

Three numbered steps, each with one sentence:

1. **Save websites** — Create a session and paste the links you want to keep.
2. **Organize your work** — Use profiles to separate projects or contexts.
3. **Open them anywhere** — Sign in, restore your workspace, and open the saved URLs.

### Privacy section

Use a restrained light-tint panel titled **Built for private browsing habits**.

- No analytics, telemetry, or tracking pixels
- Local use works without an account
- Account sync is optional and protected by owner-only access rules
- Cookie and proxy data are never automatically applied to a browser

Avoid implementation-level claims, security badges without meaning, or excessive compliance logos.

### Final CTA and footer

- Headline: **Stop rebuilding the same tabs.**
- CTA: **Start saving sessions**
- Footer links: Privacy, Terms, Help, Sign in
- Include a concise copyright line and no promotional clutter

## Authentication screen

Authentication should be a focused, low-friction screen for accessing sync. It must not make users feel blocked from using local WebSave features.

### Entry behavior

- Users can use local session saving without an account where supported.
- Show authentication when the user chooses Sync, Restore workspace, or another account-only action.
- After successful sign-in, return the user to the action they initiated.

### Layout

- Centered single-column card, 380–440px wide, on a quiet light background
- Small WebSave wordmark above the card
- No sidebar, session data, or distracting marketing content
- Footer link back to the landing page

### Sign-in state

- Title: **Sign in to sync your workspace**
- Supporting copy: “Use your account to move saved sessions and profile settings between devices.”
- Email input
- Password input with show/hide password control
- Primary button: **Sign in**
- Secondary link: **Create an account**
- Link: **Forgot password?**
- Divider only when social sign-in is actually supported; do not show unavailable providers
- Quiet secondary action: **Continue without signing in**

### Sign-up state

- Title: **Create your WebSave account**
- Supporting copy: “Your account enables private workspace sync across devices.”
- Email, password, and confirm-password inputs
- Password requirements shown before validation failure
- Primary button: **Create account**
- Secondary link: **Already have an account? Sign in**
- Required consent only for necessary Terms and Privacy links; no marketing opt-in by default

### Password reset state

- Title: **Reset your password**
- Supporting copy: “Enter your email and we’ll send a reset link.”
- Email input and **Send reset link** button
- Confirmation: “Check your inbox for a password reset link.”
- Return-to-sign-in link

### Account feedback and errors

- Field-level errors should explain the next action: “Enter a valid email address,” “Password must be at least 8 characters,” or “That email and password do not match.”
- Network failure: “Couldn’t reach WebSave. Check your connection and try again.”
- Account creation collision: “An account already uses this email. Sign in instead.”
- Never expose raw Firebase/authentication provider error codes.
- Preserve entered email after a failed attempt; never preserve a password after navigation or reload.

### Signed-in confirmation

- After sign-in, show a short success toast: “Signed in. Your workspace is ready to sync.”
- Settings shows the account email and a visible **Sign out** button.
- Signing out confirms only when an in-progress sync or unsaved form would be interrupted. Signing out never deletes local sessions.

### Product principles

- **Web-first:** Works entirely in the browser as a responsive website.
- **Local-first:** The current browser remains useful without an account.
- **Private by default:** No analytics, telemetry, tracking pixels, or surprise sharing.
- **Plain language:** Use “session”, “profile”, “backup”, “sync”, and “restore”; explain irreversible actions before they happen.
- **Useful defaults:** Notifications are off by default; autosave never runs when nothing changed.
- **Safe recovery:** Restores and destructive actions always require confirmation.
- **Progressive disclosure:** Keep advanced profile, cookie, proxy, and backup options out of the main session flow until needed.

## Primary users and jobs

| User | Core job | Successful outcome |
| --- | --- | --- |
| Researcher | Preserve groups of sources for later | Opens a named set of links exactly when needed |
| Multi-context user | Keep work, personal, and client browsing separate | Finds the right sessions under the right profile |
| Returning user | Recover after an accidental close or lost browser state | Restores a recent recovery snapshot quickly |
| Cross-device user | Continue on another computer | Signs in, restores the workspace, and opens saved URLs |
| Collaborator | Send a small, intentional set of sessions | Creates a bundle containing only selected content |

## Information architecture

The app uses a persistent left sidebar on desktop and a drawer on smaller screens.

### Sidebar

- Brand: **WebSave**
- Profile picker: labeled simply **Profile**
- Primary action: **New session**
- Navigation:
  - Overview
  - All sessions
  - Search
  - Favorites
  - Recovery
  - Backups & sync
  - Profiles
  - Proxies
  - Settings

Do not show autosaved snapshots inside All sessions. Recovery owns that content.

### Overview

The overview is a concise home screen, not a control panel.

- Primary action: New session
- Four compact metrics: Saved sessions, Saved websites, Favorites, Recovery snapshots
- Recent sessions list with an Open action
- Quick links: Search, Favorites, Recovery, Sync
- Empty state: “Create your first session to save websites for later.”

### All sessions

- Search field for the currently selected profile
- Sort/filter controls only when needed
- Session cards with title, link count, updated date, profile metadata, and clear actions
- Actions: Open links, rename, add links, remove a link, favorite a link, copy a session link, delete
- Empty state: “No sessions in this profile” with Create session action

### Search

Searches every saved session, across profiles when the user selects “All profiles.”

- Search by title, URL, domain, or keyword
- Filters: profile, date range, domain, favorites
- Results identify the source session and profile
- Result actions: Open URL, open source session, favorite link, copy URL
- No search-history feature in the main UX unless it serves a direct, visible user need

### Favorites

- One simple list of hearted links
- Search and domain filtering
- Open, copy, remove from favorites

### Recovery

Recovery is separate from saved sessions.

- Show only recent automatic snapshots, grouped by date/time
- Explain the retention window in one short line
- Actions: Review links, restore as a new session, delete snapshot
- Never overwrite saved sessions automatically

### Backups & sync

This is the single place for cross-device transfer, imported backup files, and selective sharing.

#### Account sync

- Signed-out state: explain that signing in enables sync between devices; show Sign in
- Signed-in state: show account email, **Sync now**, **Restore workspace**, and **Sign out**
- Changes sync automatically while the user is signed in; Sync now is an optional immediate upload
- Restore workspace warns that it replaces the current workspace before proceeding
- After restore, reload the workspace and confirm success

#### Local backups

- Create a named backup
- Show date, saved-session count, and link count
- Actions: Restore, download, delete
- Restore confirmation must plainly state:
  - Current sessions and search history will be cleared first
  - The selected backup replaces them
  - The action cannot be undone without another backup
- Preserve backup files/records when restoring a backup

#### Portable backup files

- Create encrypted backup file
- Restore encrypted or JSON backup file
- File restore must show the same replacement warning before data is changed
- Clearly explain password requirement for encrypted backups

#### Sharing

- Card title: **Share selected sessions**
- CTA: **Customize bundle**
- Modal includes:
  - Session checklist with select all / clear all
  - Per-session link count
  - Optional toggle: Include profile settings
  - Plain explanation that profile settings can include folders, tags, cookie JSON, and proxies
  - Create bundle action disabled until at least one session is selected
- Newly created bundle is copied to the clipboard when permitted
- Bundle list supports Copy and Revoke
- Do not share anything automatically

#### Cross-device guidance

Use one compact card titled **Using synced data on another device**:

- **URLs:** Sign in, restore, then open any saved URL from a session or search result.
- **Cookies:** Open Profiles and review, edit, export, or import the restored cookie JSON. Browsers do not apply cookies automatically.
- **Proxies:** Open Proxies and copy the restored endpoint into the browser or network configuration that should use it.

## Sessions

### Create session

New Session is available from the sidebar and all relevant empty states.

Required fields:

- Session name
- One or more valid URLs

Optional fields:

- Notes
- Profile (preselected to the current profile)
- Favorite selected links

Input methods:

- Paste multiple URLs, one per line
- Add individual URL fields
- Import a compatible JSON file if supported

Validation:

- Normalize URLs
- Reject blank or malformed URLs with inline guidance
- De-duplicate within a session
- Preserve titles when known; use URL/domain as fallback

### Open session

- “Open links” opens URLs in a user-initiated way compatible with browser popup rules
- Give feedback if the browser blocks multiple tabs
- “Open session” from Profiles first switches to that profile, then shows its sessions
- Never claim to recreate a browser identity, cookie jar, or proxy setup automatically

## Profiles

Profiles organize saved sessions and reusable settings. They are not desktop profiles.

### Profile list

Each profile row shows:

- Color marker and name
- Folder
- Proxy assignment
- Cookie count
- Session count
- Actions: Open sessions, Manage cookies, Import cookies, Export cookies, Edit, Delete

Do not use an “Active” badge. The sidebar picker communicates the current profile.

### Profile behavior

- Switching the sidebar picker changes the current working profile
- New sessions are assigned to the current profile
- Opening a profile’s sessions both selects the profile and navigates to All sessions
- Deleting a profile requires confirmation and moves its sessions to the default profile
- Every workspace has a default profile that cannot be deleted unless another default is selected

### Cookie management

- Provide a readable cookie JSON editor
- Import either a JSON array or `{ "cookies": [] }` format
- Export a named JSON file
- Clear cookies requires confirmation
- Explain that saved cookie data is reusable data, not an instruction to automatically log into sites

## Proxies

The Proxies page manages named proxy settings associated with profiles.

- Fields: name, protocol, host, port, username optional, password optional
- Validate host and port
- Copy endpoint action
- Clear privacy explanation: WebSave stores settings; the user chooses where to configure the proxy in their browser or network
- Avoid implying that the website can route another browser’s traffic through the proxy

## Autosave and recovery behavior

Autosave is optional and intentionally unobtrusive.

- Triggers: time interval, tab-change threshold, or both
- Do not save if nothing changed
- Notifications default to off
- Keep autosaves out of All sessions and Search by default
- Retain recent recovery snapshots for the configured window
- Recovery restore should create a regular saved session rather than silently overwriting work

## Daily history and favorites

Daily history is optional and never a primary navigation distraction.

- When enabled, group opened/saved links into one date-based record per day
- Display visit counts for repeated URLs
- Never record ignored domains or incognito/private browsing data
- Favorites are the simple, durable way to mark a link for later

## Visual system

### Tone

Quiet confidence: professional, useful, and privacy-respecting. The interface should resemble a carefully designed productivity product, not a browser utility or developer console.

### Layout

- Light background with white cards and subtle borders
- Desktop: 240–256px sidebar and centered max-width content area
- Mobile: bottom-safe spacing, drawer navigation, one-column cards, 44px minimum touch targets
- Use responsive grids that collapse naturally

### Typography

- Modern system sans-serif
- Page titles: 26–30px, semibold
- Section titles: 16–18px, semibold
- Body: 14–15px, comfortable line height
- Labels and metadata: 11–13px
- Avoid all-caps except small navigation labels where it improves scanning

### Color

- Primary: restrained blue for primary actions and selected navigation
- Neutrals: slate/gray scale for text and structure
- Success: muted green
- Warning: warm amber
- Destructive: accessible red
- Do not use color as the only status indicator

### Components

- Buttons: Primary, secondary, quiet/destructive; clear disabled/loading states
- Cards: 10–14px radius, subtle border, little or no shadow
- Dialogs: clear title, concise outcome warning, Cancel first, destructive action explicitly named
- Empty states: one sentence and one primary next step
- Toasts: short success/error feedback; never rely on toast alone for destructive confirmation

## Content guidelines

Use direct, customer-facing language.

### Preferred language

- “Save websites for later”
- “Open sessions”
- “Sync across devices”
- “Restore workspace”
- “Manage cookies”
- “Copy proxy address”
- “This will replace your current sessions”

### Avoid

- “Local SQLite is the source of truth for your sessions.”
- “WebSave workspace · Local-first · sync is optional.”
- “Web tools”
- “Desktop profile sessions”
- Technical implementation claims in the UI
- Long explanatory cards that repeat visible controls

## Functional requirements

### Data model

- `Session`: id, name, profileId, tabs, type (`saved`, `autosaved`, `daily`), createdAt, updatedAt, notes optional
- `Tab`: id, title, url, domain, favicon optional, favorite boolean, description optional
- `Profile`: id, name, color, folderId optional, proxyId optional, tags, createdAt
- `Proxy`: id, name, protocol, host, port, credentials optional
- `Backup`: id, label, createdAt, counts, serialized workspace/session data
- `ShareBundle`: id, selected session data, optional profile data, createdAt, active/revoked state

### Firebase sync

- Authentication is required for cloud sync
- Store one workspace document per authenticated user ID
- Sync sessions and profile store together
- Continuously sync sessions, searches, profiles, folders, tags, cookies, proxies, and supported WebSave preferences to the cloud while signed in
- The auto-synced workspace document is write-only from the app; recovery is always from a local file
- Encrypted backup files are also stored in the cloud and may be read back by their owner
- Only the authenticated owner can access their workspace and backup documents
- Recover gracefully from expired auth, offline mode, missing workspace, and permission errors
- Never put Firebase credentials, secrets, or service-account keys in client code

### Firestore security rules

```rules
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

### Cloud backup copies

Encrypted backup copies are stored in the `websave_backups` collection (free Spark tier). No paid Firebase Storage bucket is used.

## Reliability, security, and privacy requirements

- Validate and sanitize all imported data and URLs
- Use HTTPS in production
- Handle quota, offline, blocked-popup, permission, and malformed-import errors with useful messages
- Confirm destructive actions: clear all data, restore backup/workspace, delete backup, delete profile, clear cookies
- Preserve source backups during restore
- Do not log cookies, passwords, proxy credentials, or full session payloads to analytics or console in production
- Encrypt exported backup files with a user-provided password when encryption is offered
- Use accessible labels, keyboard navigation, visible focus styles, and semantic dialogs
- Meet WCAG 2.1 AA contrast and interaction expectations

## Performance requirements

- Initial usable screen under 2.5 seconds on a typical broadband connection
- Search results update within 150ms for 5,000 saved URLs
- Use virtualization or pagination for very large session lists
- Avoid loading heavy sync/backup code until its screen is opened
- Optimistically update simple local UI actions with reliable rollback/error states

## Acceptance checklist

- A new user can create and open a session without a guide.
- Autosaves only appear in Recovery.
- A user can switch profile, create a session, and see it under that profile.
- A user can open a profile’s sessions directly from Profiles.
- Cookie JSON can be pasted, imported, exported, and cleared safely.
- Proxy data can be assigned to a profile and copied for manual browser/network configuration.
- Search finds a URL by keyword, date, or domain.
- Sync uploads and restores sessions plus profiles for the signed-in user only.
- Restore actions warn that current data will be replaced and require confirmation.
- A signed-in user can visibly sign out.
- Share bundles allow selecting sessions and including/excluding profile settings.
- No customer-facing screen refers to a desktop tool, browser extension, Web tools, SQLite, or implementation internals.
- Desktop, tablet, mobile, keyboard, and screen-reader paths are all usable.

