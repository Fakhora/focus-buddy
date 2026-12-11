# Focus Buddy

A privacy-first study companion with an Egyptian personality. Plan sessions, study with a
friendly cat who never judges you, take a proper tea-and-biscuit break, join subject-matched
group rooms, and review honest progress — in Egyptian Arabic or English, on desktop or mobile.

> **Your Focus. Your Buddy. Your Success.**

---

## Current build status

Focus Buddy now runs with a **real Node backend**. Local development uses only built-in
Node modules (`node:http`, `node:sqlite`, `node:crypto`) and the bundled SQLite file.
The Vercel deployment runs the same API as a serverless function and stores data in a
hosted libSQL/Turso database, because Vercel Functions have no persistent disk.

- Passwords are hashed with **scrypt** on the server. No password, hash, recovery code or
  session token is stored in browser storage.
- Sign-in is a **signed, HttpOnly cookie** valid for **20 hours**, surviving browser restarts.
  Manual logout deletes the session immediately.
- Admin is granted **only** by a one-time, server-issued invite code claimed by the exact
  invited email. Signup, profile edits, crafted API calls and delete/re-create cannot grant
  admin. The browser never receives an admin password, key or secret.
- Group rooms, chat, join/leave events, friends, DMs, notifications, leaderboards and reward
  decisions are persisted in SQLite and enforced by the server.
- Camera frames, session notes and the private timer remain on the device. Nothing camera-related
  is uploaded, recorded or shared.

The original WASLA prototype is preserved at `archive/wasla-app/` and is not part of this app.

---

## Quick start

Requirements: **Node.js 26+** (for built-in `node:sqlite`) and npm.

```bash
npm install
npm run dev
```

Open <http://localhost:5173>. This starts **both** the Vite dev server and the backend
(`http://localhost:3001`). `ADMIN_EMAIL` (default `mariamfakher0@gmail.com`) is only an
operator label; it grants **no** role by itself. To create an administrator, an operator on
the server issues a one-time invite and gives the code to the account owner out of band:

```bash
npm run admin -- invite mariamfakher0@gmail.com   # prints a one-time FBA-XXXXXX-XXXXXX code
npm run admin -- revoke mariamfakher0@gmail.com   # clears outstanding invites/claim registry
```

The registered account then claims it from the app (or `POST /api/admin/claim` with `{ code }`).
The code is single-use and only works for the invited email address.

For a production-style run:

```bash
npm run start          # builds dist/, then serves it from the Node backend on PORT
```

Copy `.env.example` to `.env.local` to override `PORT`, `ADMIN_EMAIL` or `SESSION_SECRET`.
If `SESSION_SECRET` is omitted, a random secret is generated once and reused (stored in the
database, so sessions survive restarts and work across servers).

### Deploying to Vercel

Vercel has no persistent disk, so the deployed API uses a hosted libSQL/Turso database.
The frontend build, API routes and database adapter are already configured:

```bash
# set these in Vercel (and locally before the one-time data copy)
TURSO_DATABASE_URL=libsql://your-database-your-org.turso.io
TURSO_AUTH_TOKEN=your-database-auth-token

npm run db:migrate     # optional: copy existing local accounts/data once
vercel --prod
```

See [`DEPLOY_VERCEL.md`](DEPLOY_VERCEL.md) for the complete checklist and verification steps.
Local development still uses `server/data/focus-buddy.sqlite` and needs no cloud account.

Useful scripts:

```bash
npm run typecheck      # TypeScript strict check
npm test               # Vitest unit tests
npm run test:server    # Node integration tests for the backend
npm run build          # typecheck + production build into dist/
npm run preview        # Vite preview (frontend only; no API)
```

---

## What is implemented

### Real authentication and sessions

- Sign up, log in, log out, one-time recovery-code reset, and password change.
- Password fields on every screen have a visible show/hide eye control.
- Password policy (8+ characters), rate limiting on auth endpoints, constant-time hash
  comparison, user-enumeration-resistant login errors.
- 20-hour "remember this device" behaviour via HttpOnly `SameSite=Lax` cookie. Logout and
  password change invalidate sessions immediately.
- No credentials in `localStorage` or `sessionStorage`. Legacy browser-side password hashes
  are purged on load.

### Private study room (preserved)

- Planner with display name, college, subject, goal, start/end, quick durations, study mode,
  personality, voice/camera/community preferences. New sessions are neutral (`New Study Session`);
  past subjects are optional suggestions only and the mascot is never tied to a subject.
- Timer with a single gentle planned-time prompt offering **End / +15 min / Break**. Sessions
  never stop silently. The paused-session `+15 min` bug is covered by a regression test.
- Three study modes: Screen, Paper & Pen, Mixed. Paper mode never penalises looking away.
- Private notes, activity timeline, per-interval corrections, and "No Evidence = No Judgment"
  Fair Focus consent dialog.
- Camera off by default; starts only on explicit Enable. Frames are analysed locally with
  MediaPipe, never recorded or uploaded. Stop releases tracks immediately. Battery modes and
  optional local hand tracking are preserved.

### Companion, jokes and tea (preserved and extended)

- Expanded bilingual Egyptian-Arabic dialogue library with many silly, varied lines and
  college-specific nicknames you can switch off. Gendered default lines were made neutral.
- Settings for **voice mute**, **joke level (full / reduced / off)**, **tea animations**,
  **quiet tea**, **sound effects** and **celebration sound**. Voice language setting is now
  actually honoured (it was previously overridden by the UI language).
- Tea scene with animated tray/cup/steam, mouse/touch/keyboard dipping, optional hand tracking,
  five-minute cooldown, skip and quiet mode.
- Original SVG meme library with randomised selection and cooldowns.
- Completion celebration: happy cat + fish + confetti, several rotating Egyptian lines,
  skippable, short, and triggered **only** when the full planned session was completed —
  never on browser close or manual early end.

### Group study (new)

- Subject-filtered rooms with participant counts and capacity up to 200.
- You can only create or join a room for the subject you declare you are studying; the server
  validates this and cannot be fooled by a crafted request.
- Real-time chat over authenticated Server-Sent Events, with timestamps and sender names.
- Spam limits, basic abusive-language filtering, message reporting, user blocking, local
  muting and leaving. Privacy-respecting display names (anonymous mode shows "Buddy").
- Personal timers, notes, camera state and settings are untouched by group activity. No camera or
  microphone is requested. Screen sharing is group-only, off by default and starts only after an
  explicit click on **Share screen**; the browser's native picker appears, a clear indicator and
  **Stop sharing** control are shown, and sharing stops on leave or when the browser reports the
  capture ended. No remote control, recording, persistence or public URL exists. Current members
  can view peer-to-peer media; cross-network calls need configured STUN/TURN (signaling currently
  uses host candidates only). No fake participants.

### Comfort and social additions

- Every 25 **active** study minutes, the selected companion performs a short full-body run, shows
  one rotating Egyptian Arabic phrase, then returns to idle. Breaks and paused time never count;
  the server owns the milestone counter and deduplicates notifications across refreshes and routes.
- Optional private mood picker (😊 😐 😔 😫 😰 😴 💪) with supportive Arabic wording. It is never
  inferred, never stored as history and never published unless you explicitly share your words.
- Calm neutral, baby-blue and rose-pink palettes can be chosen at signup/onboarding or later in
  Settings. They layer over light/dark/system and are not gender-assumptive.
- Signup asks for an explicit **female or male full-body Pixel Art character**, with both previews
  shown after the account credentials. A name, email or any other account data is never used to
  guess it. Settings → Personalization can later change the character type, skin, hairstyle and
  hair colour, outfit or dress, accessory and handheld item, alongside the animal, drink, snack and
  theme. Switching character type keeps every unlocked reward and safely stores an incompatible
  outfit so it returns when the original type is chosen again; study history and other preferences
  are never reset by a cosmetic change.
- Original full-body SVG animals have gentle idle breathing, blinking, head and tail movement and
  tiny steps. Reduced Motion and the companion idle switch stop idle motion.
- Tea/drink breaks support pickup, drag/dip, return and a cute reaction, including drink-specific
  straw/pearls, marshmallows and ice. Arabic speech happens only after an explicit tea interaction,
  uses local browser voices, has a text fallback and never contacts an external voice service.
- Public profiles show only opted-in college/department, aggregate hours/sessions, badges and the
  selected animal avatar. Private profiles require follow approval; accept/decline and follow back
  are server-authorised. A friend's **يلا نذاكر مع بعض** invitation opens one subject-matched group
  room on acceptance, with independent personal timers and no notes/history.

### Admin (new)

- Admin-only dashboard guarded by a server-side role check on every request.
- Active rooms, join/leave events with timestamps, and platform statistics.
- Reward suggestions derived from real last-3-month activity (completed plans, consistency,
  ticked-off tasks), with **Approve / Reject / Postpone**, recorded decision history and a
  separate **Delivered** state with delivery date and note. No automatic promises or spending.
- The mascot only suggests rewards; it never promises, spends, boosts ranks or grants admin.

### Leaderboard (new)

- One all-time ranking with exactly three visible things per row: **the person** (profile
  picture, else their Pixel Art character, plus display name), their **total completed study
  hours**, and their **longest completed single session**.
- Totals come only from sessions the server marked fully completed. Abandoned, cancelled and
  partial plans never count, pauses are subtracted, and a retried/duplicated session is counted
  once.
- **Tie-break (documented and deterministic):** equal total completed time ranks by the longer
  single completed session, then display name (`localeCompare`), then user id as a stable final
  fallback. The order is therefore identical on every refresh and for every viewer.
- Existing privacy and blocking rules apply: users can hide themselves from the board, private
  accounts appear only to themselves or an accepted follower, and blocked accounts disappear in
  both directions. No bio, subject, notes, email, session history or private fields are exposed.
- Friendly, colourful rows and plain-language explanations of what counts.

### Navigation and UX

- Help and subpages have a real Back control using history, with a safe fallback to home and
  scroll restoration where practical.
- Browser back and direct links work. An active study session is never lost when navigating.
- Responsive layouts, loading/empty/error states, accessible labels, RTL, reduced motion,
  keyboard controls, and translated interface title.

---

## Architecture

```text
browser (React SPA)
  │  fetch /api/...  (credentials: same-origin; HttpOnly cookie)
  ▼
Node backend (server/index.js)
  ├── routes/auth.js       signup/login/logout/reset/password/onboarding/delete
  ├── routes/sessions.js   server-owned session lifecycle, pauses, breaks, tasks
  ├── routes/rooms.js      rooms, membership, chat, SSE, reports/blocks/mutes
  ├── routes/social.js     follows, friends, DMs, invites, notifications, prefs
  ├── routes/admin.js      leaderboard + admin-only overview and rewards
  ├── auth.js              scrypt hashing, signed 20h cookie, invite-only admin
  ├── notifications.js     deduplicated, preference-gated user notifications
  ├── events.js            SSE fan-out
  ├── leaderboard.js       all-time completed-time ranking with privacy and a fixed tie-break
  ├── db.js                SQLite schema + additive migrations (node:sqlite)
  └── data/                local DB + generated session secret (git-ignored)
```

---

## Database and migrations

The live app uses `server/data/focus-buddy.sqlite`, created automatically on first start by
`server/db.js` with `CREATE TABLE IF NOT EXISTS`. Tables:

`users`, `auth_sessions`, `admin_invites`, `admin_claims`, `study_sessions`, `tasks`,
`rooms`, `room_members`, `room_events`, `room_join_requests`, `room_mutes`, `messages`,
`blocks`, `reports`, `user_reports`, `follows`, `friend_requests`, `friendships`,
`dm_threads`, `dm_messages`, `study_invites`, `notifications`, `presence`,
`reward_actions`.

Small forward-compatible `ALTER TABLE` statements add new columns (subject, anonymity,
session breaks/pause state, settings/profile JSON, leaderboard visibility and reward
delivery details) to databases created by earlier revisions. There is no destructive
migration step. Delete `server/data/` to start with an empty database.

`supabase/migrations/0001_init.sql` is the earlier owner-only RLS schema for personal study
data. It is kept for reference and future Supabase work, but is **not wired into the app**;
the Node SQLite backend is the live data store.

---

## Environment and configuration

`.env.local` (server-only unless prefixed `VITE_`):

| Variable | Purpose |
| --- | --- |
| `PORT` | Backend port, default `3001`. |
| `ADMIN_EMAIL` | Operator label for invite auditing. It never grants a role by itself. |
| `SESSION_SECRET` | Optional cookie signing secret; generated locally and reused if omitted. |
| `DB_FILE` | Optional SQLite path override, useful in tests. |
| `VITE_MEDIAPIPE_WASM_URL`, `VITE_FACE_MODEL_URL`, `VITE_HAND_MODEL_URL` | Optional self-hosted MediaPipe assets. |

Never put passwords, cookies, service-role keys or `SESSION_SECRET` in a `VITE_` variable —
those are public in the browser bundle.

Security headers are set on every backend response. `Secure` is added to the session cookie
when `NODE_ENV=production`; deploy behind HTTPS.

---

## Tests and verification

- `npm test` — 32 frontend unit tests (crypto, utils, fair focus, companion dialogue, reducer).
- `npm run test:server` — 21 backend integration tests covering HttpOnly 20-hour cookies,
  recovery codes, invite-only admin provisioning and delete/re-create escalation, admin
  endpoint protection and metadata-only payloads, honest session lifecycle (pause/resume,
  same-ID extension, once-only celebration, abandoned sessions), real task-based scoring and
  reward delivery, subject-matched room joins, chat/moderation/SSE, friends/DMs/invites,
  notifications, presence and access boundaries.
- `npm run typecheck` and `npm run build` pass.
- Browser smoke checks covered sign-up, login, neutral planner defaults, password reveal,
  room chat, leaderboard, admin gating and navigation.

---

## Known limitations

- There is no email service or email verification. Password reset uses the one-time recovery
  code shown at sign-up. Admin access uses server-issued invites, but ownership of the
  `mariamfakher0@gmail.com` identity has not been verified by email; add an email delivery
  integration before exposing this to the public.
- Chat filtering is deliberately basic (case-insensitive word masking plus rate limits). It
  reduces abuse but is not a full moderation pipeline.
- MediaPipe WASM/models are fetched from a CDN unless you self-host them via the `VITE_`
  variables above.
- Arabic speech quality depends on the browser/OS voices. Dialogue always appears as text.
- The old Supabase SQL schema is not integrated with this backend; do not apply it expecting
  the current Node app to use it.
- Presence is minimal and opt-in (subject, start time and last-seen only); it is not a
  surveillance or emotion-tracking feature. Real group study happens in subject-matched
  group rooms with server-backed chat.
- This is a small self-hosted application, not a horizontally scaled service. SQLite and the
  in-memory SSE/rate-limit maps are per-process.

---

## Privacy summary

Camera frames never leave the device, are never recorded, and are never shared. Screen sharing is
group-only, opt-in and peer-to-peer; signaling is authenticated, in-memory and current-member-only,
with no media stored, no remote control and no public viewing URL. Only the minimum study metadata
needed for honest progress and leaderboards is sent to the server; notes and observation labels stay
local. Group chat is visible only to room members. Private DMs are stored normally by the server and
are **not** end-to-end encrypted. The in-app Privacy page contains the full plain-language policy.

Original SVG artwork, Arabic copy and dialogue are used throughout — no external images or
copyrighted characters.

---

## License

Provided as-is for the Focus Buddy project. Original artwork and copy in this repository.
