# SIGNVERSE REST API Reference

Base URL (local): `http://localhost:4000/api`

Authentication headers (one of):
- `Authorization: Bearer <jwt>` (registered account)
- `X-Guest-Token: <guestToken>` (anonymous guest session)

---

## Health

### `GET /api/health`
Returns service and PostgreSQL connectivity status.

---

## Authentication

### `POST /api/auth/guest`
Creates or resumes an anonymous player profile with default progress, gesture mappings, accessibility settings, and statistics.
- Body: `{ "displayName"?: string, "existingGuestToken"?: string }`
- Response `201/200`: `{ "guestToken": string, "profile": PlayerProfile }`

### `POST /api/auth/register`
Registers a new user account and profile.
- Body: `{ "username": string, "email": string, "password": string }`
- Response `201`: `{ "token": string, "profile": PlayerProfile }`

### `POST /api/auth/login`
Authenticates an existing user.
- Body: `{ "emailOrUsername": string, "password": string }`
- Response `200`: `{ "token": string, "profile": PlayerProfile }`

---

## Profile & Preferences

### `GET /api/profile` *(Auth required)*
Returns the full hydrated player profile including progress, completions, recent scores, gesture preferences, accessibility settings, and statistics.

### `PATCH /api/profile` *(Auth required)*
Updates `displayName` or `avatarId`.

### `PUT /api/preferences/gestures` *(Auth required)*
Updates `mappings`, `confidenceThreshold` (`0.4–0.95`), `smoothingFrames` (`1–12`), `sensitivity` (`0.5–1.8`), and `calibrationDone`.

### `PUT /api/preferences/accessibility` *(Auth required)*
Updates `captionsEnabled`, `visualSoundIndicators`, `directionalIndicators`, `highContrast`, `textScale`, `animationIntensity`, `extendedTiming`, `simplifiedMode`, `adaptiveAssistanceEnabled`, `keyboardFallbackEnabled`.

---

## Gameplay & Telemetry

### `GET /api/game/progress` *(Auth required)*
Returns `progress`, `completions`, and recent `scores`.

### `POST /api/game/levels/:levelNumber/complete` *(Auth required)*
Records level completion (`levelNumber` 1–4), awards elemental sigils, unlocks the next level, updates best score/stars, and returns updated profile.

### `POST /api/stats/session` *(Auth required)*
Aggregates gesture attempts, successes, false activations, inference latency, response time, and adaptive interventions into `GameplayStatistic`.

### `GET /api/stats` *(Auth required)*
Returns aggregated statistics, score history, and level completions.

### `GET /api/game/leaderboard`
Returns top 10 players ordered by sigils collected and total score.
