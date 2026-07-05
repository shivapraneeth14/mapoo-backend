# Progress

## ✅ Step 1 — Express + MongoDB
Port 5001, helmet/CORS/rate-limit, env validation, health check.

## ✅ Step 2 — Auth (full)
Signup with live validation + username check + password checklist, login (JWT httpOnly cookie + body), forgot/reset password (two-step, SHA256 token hash, 30min expiry), rate limiting (login 5/15m, signup 3/h, forgot 1/60s). All edge cases tested.

## ✅ Step 3 — User profile model
Complete User schema: email, username, password (bcrypt 12), interests, avatarCategory, location (2dsphere), locationPrivacy, messagePermission, blockedUsers, resetToken/expiry with TTL index. CRUD via `GET/PATCH /users/me`, `PATCH /users/location`, `GET /users/:id` (public profile with fuzzed coords).

## ✅ Step 4 — Geo endpoint
`GET /geo/nearby` — 2dsphere geospatial query, excludes hidden users + blocked users + self, deterministic coordinate fuzzing (±500m fuzzed, ±100m visible), pagination (limit 20), `hasMore` flag. Tested with 8 seeded users around NYC.

## ✅ Step 5 — Interest search
`GET /geo/search?q=plumber` — regex search on interests array + geo filter. Returns fuzzed users matching query.

## ✅ Step 6 — React + Leaflet map
Vite + React, react-leaflet with OpenStreetMap tiles, geolocation via `navigator`, own marker with custom icon (purple dot), nearby user markers as avatar-based divIcons, location sent to server via PATCH.

## ✅ Step 7 — Search bar
Debounced (300ms) search input on Map tab, dropdown results with avatar + username + interests, wired to geo/search endpoint.

## ✅ Step 8 — Profile card
Modal overlay with: avatar (64px), username, interest tags, "Send Chat Request" button, Block/Report buttons with confirm + report form.

## ✅ Step 9 — Chat request system
ChatRequest model (fromUser, toUser, status: pending/accepted/declined). `POST /chat/request` (rate limited 10/h, checks self/blocked/matches/nobody, auto-accepts reverse), `GET /chat/requests` (pending + accepted + sent), `PATCH accept/decline`. ChatPage UI with pending (accept/decline), active chats (clickable), and sent requests. Real-time socket notifications for new requests + acceptances.

## ✅ Step 10 — Socket.io real-time messaging
JWT auth on connect, automatic join to user notification room (`user:{userId}`). Chat rooms via `join_room`/`leave_room`. `send_message` persisted to DB + emitted to room. Typing indicators with 2s timeout. Messages endpoint for history.

## ✅ Step 11 — Settings screen
`/settings` page: editable interests (comma-separated), avatar category, location privacy toggle (visible/fuzzed/hidden) with description, message permission toggle (everyone/matches/nobody) with description. Pending requests viewable + actionable. Settings button on Map & Chat headers. Logout.

## ✅ Step 12 — Block/report
`POST /block` — adds to blockedUsers, auto-declines pending requests. `POST /unblock`. `GET /blocked`. `POST /report` — creates Report document, prevents duplicates. Blocked users excluded from geo queries. Block/Report buttons in ProfileCard.

## ✅ Step 13 — Skeuomorphic styling pass
Complete. Created shared `client/src/styles/theme.js` with consistent:
- Color palette (bg, accent, text, success, error, warning)
- Shadow system (raised/pressed/raisedSm/pressedSm/card/cardSm/glow)
- Border radius scale (sm/md/lg/xl/round)
- Spacing scale (xs through xxl)
- Font size scale

Applied to all components: Login, Signup, ForgotPassword, ResetPassword, MapPage, ChatPage, SettingsPage, ChatRoom, SearchBar, ProfileCard, BottomNav, AvatarIcon, UserMarker, PasswordChecklist.

Every component now uses shared shadow logic, consistent border radius, and matched spacing. Buttons have pressed states. Cards use `shadow.card`. Inputs use `shadow.pressed`. Avatar circles use `shadow.raisedSm`.

## ✅ Phase 1 — Landing page, onboarding, and empty states

**Landing page** (`client/src/pages/Landing.jsx`):
- Public route at `/` — before login/signup
- Hero with tagline copy about neighborhood discovery
- Primary CTA "Get started ↗" → `/signup`, secondary "See who's around" scrolls to features
- 4 feature cards: See who's around (map), Search by interest/job, Chat then decide, Events and walk-ins
- Footer: login link + privacy note
- Neumorphic styling matching theme

**Onboarding carousel** (`client/src/pages/Onboarding.jsx`):
- Route at `/onboarding`, shown after first login/signup
- 3 screens: Map (see who's nearby) → Search (find your people) → Anonymous chat
- Skip button, Back/Next/Get Started navigation, dot indicators
- Sets `localStorage.mapoo_onboarded = 'true'` on completion/skip, then redirects to `/map`

**Empty states**:
- MapPage: Overlay when no nearby users ("No one nearby yet — be the first to post an event!") and when search yields no matches ("Try a different search or browse all nearby")
- ChatPage: Richer empty state with explanation of chat-request flow + "Find people on the map" CTA button

**Router changes** (`client/src/App.jsx`):
- `/` → Landing, `/onboarding` → Onboarding, `*` → `/`
- `PublicRoute` redirects logged-in users to `/map`
- `AppLayout` component manages BottomNav visibility (hidden on landing & onboarding)
- Settings route now protected (was public)
- Login redirects to `/onboarding` if not onboarded, `/map` otherwise
- Signup always redirects to `/onboarding`

# Running
- Server: `http://localhost:5001` (backend in `server/`)
- Client: `http://localhost:5173` (frontend in `client/`)

# Decisions
- Port 5001 (macOS ControlCenter uses 5000)
- ESM modules throughout
- Deterministic coordinate fuzzing by userId hash
- Emoji-based avatar icons (will replace with custom SVG in styling pass)
- Onboarding tracked via localStorage rather than DB field (simpler, no extra API call)
- Landing page is a single scrollable page with neumorphic cards (no external dependencies)
