# Production Readiness Checklist

> Work through each item in order: **plan → implement → test → fix → verify clean → next item**.
> Update `PROGRESS.md` after each section.

---

## 1. Testing — do all of these, in order

### Unit tests
- [ ] Auth logic (password hashing, JWT sign/verify, token expiry)
- [ ] Geo-fuzzing function (confirm it never returns exact coordinates, confirm it's deterministic per user)
- [ ] Chat-request state machine (pending → accepted/declined, no invalid transitions)

### Integration tests (real HTTP requests against a real test DB)
- [ ] Full signup → login → forgot password → reset → login again loop
- [ ] Signup with duplicate email/username — confirm correct error
- [ ] Signup with weak password — confirm rejected with the specific rule
- [ ] Geo/nearby endpoint respects location-privacy setting (visible/fuzzed/hidden)
- [ ] Message-permission setting blocks disallowed chat requests at API level
- [ ] Blocking a user: disappears from geo results, pending requests auto-decline
- [ ] Event creation, auto-expiry, join flow, walk-in vs message-first behavior

### End-to-end tests (Playwright)
- [ ] New user: landing → signup → onboarding → empty map → create profile tags
- [ ] Two-browser: user A sends chat request, user B sees it pending, accepts, both message in real time
- [ ] Event creation by user A visible on user B's map, user B joins, group chat works

### Manual QA pass (real phone browser)
- [ ] Geolocation permission prompt and denial handling
- [ ] Onboarding carousel, empty states, all screens at 520px / 480px / 380px
- [ ] Slow/flaky network: Socket.io reconnection behavior

### Load/stress basics
- [ ] Simulate ~50-100 concurrent users via script — note response times

### Security-specific testing
- [ ] `npm audit` on client and server — fix or document high/critical vulns
- [ ] MongoDB operator injection (`{"$gt": ""}`) — confirm rejected
- [ ] XSS (`<script>` tags) — confirmed escaped/sanitized on render
- [ ] Rate limits trigger (hit login 6+ times — 6th blocked)
- [ ] JWT expiry enforced (tampered token rejected by API)

---

## 2. Production security settings

### Secrets & environment
- [ ] `.env` in `.gitignore`, never committed (check git history)
- [ ] All secrets from environment variables, never hardcoded/logged
- [ ] Separate dev vs production `.env` — production JWT secret is new, long, random
- [ ] JWT secret and Mongo credentials rotated if ever exposed

### Auth & session security
- [ ] JWT stored only in httpOnly, Secure, SameSite cookie — remove localStorage copy
- [ ] CSRF protection (double-submit cookie token or equivalent)
- [ ] Password reset tokens: single-use, 30-min expiry, cryptographically random
- [ ] bcrypt cost factor at 12

### Input handling
- [ ] All user input validated server-side (express-validator on every route)
- [ ] MongoDB query sanitization (`express-mongo-sanitize`) strips `$`/`.` operators
- [ ] Message/bio/interest content sanitized before storage/rendering

### Network & headers
- [ ] HTTPS enforced everywhere in production
- [ ] `helmet` middleware active with sensible defaults
- [ ] CORS configured to allow only actual frontend origin(s)
- [ ] Secure cookie flags (`Secure`, `HttpOnly`, `SameSite=Strict/Lax`) confirmed

### Rate limiting
- [ ] Rate limits NOT skipped in production (check the conditional in code)

### Infrastructure
- [ ] MongoDB Atlas: IP allowlist or VPC peering, not `0.0.0.0/0`
- [ ] Database user scoped to least privilege
- [ ] Redis adapter noted for Socket.io if multiple server instances
- [ ] Automated database backups enabled
- [ ] Swap Gmail SMTP for real transactional email provider

### Error handling & logging
- [ ] No stack traces sent to client in production
- [ ] Basic server-side error logging (file or error tracker)
- [ ] Logs must not contain passwords, tokens, or sensitive fields

---

## 3. Privacy

- [ ] Written privacy policy exists, linked from landing page and in-app
- [ ] Location fuzzing runs on every endpoint that returns another user's location
- [ ] Account deletion: real "delete my account" action that removes/anonymizes data
- [ ] Data retention policy documented (chat messages, location history, deleted accounts)
- [ ] No third-party analytics/tracking without disclosure in privacy policy
- [ ] Photo uploads (future): treated as separate privacy review
