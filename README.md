# FuelWell — AI-powered personal nutrition & fitness platform

A full-stack Next.js app: secure accounts, a 7-part onboarding questionnaire, personalised meal and workout planning, an AI food scanner, AI assistant, food journal with a personal food database, hydration, habits & streaks, nutrition score, statistics, weekly AI review, grocery lists, special events, challenges & badges, reminders, fasting (with safety controls), supplement education and Fitbit integration.

## Quick start

Requirements: **Node.js 20+**.

```bash
npm install
cp .env.example .env        # then set APP_SECRET (and optionally ANTHROPIC_API_KEY)
npx prisma db push          # creates the SQLite database (prisma/dev.db)
npm run dev                 # http://localhost:3000
```

Generate `APP_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Environment variables

| Variable | Required | What it enables |
|---|---|---|
| `DATABASE_URL` | yes | Database connection (`file:./dev.db` for SQLite). |
| `APP_SECRET` | yes | Encrypts third-party OAuth tokens at rest (AES-256-GCM). |
| `APP_URL` | recommended | Public base URL for password-reset links and OAuth redirects. |
| `ANTHROPIC_API_KEY` | for AI | Food scanner (Claude vision), AI assistant, AI meal ideas, AI nutrition strategy, AI weekly-review recommendations, AI event tips. Get a key at console.anthropic.com. |
| `ANTHROPIC_MODEL` | no | Override the model (default `claude-sonnet-5-5`). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | for email | Sends password-reset emails. Without SMTP, reset links are printed in the server console (and shown on screen in development only). |
| `FITBIT_CLIENT_ID`, `FITBIT_CLIENT_SECRET` | for Fitbit | Fitbit Web API OAuth. Register an app at dev.fitbit.com (OAuth 2.0 type "Personal" or "Server"), redirect URL `{APP_URL}/api/integrations/fitbit/callback`. |

**Without `ANTHROPIC_API_KEY` the app still works**: meal plans come from the built-in planning engine (48 recipes with per-user filtering, scoring and explanations), the strategy and weekly review use rule-based text, and every AI-only feature shows an honest "not configured" state — no fake results.

## Architecture

- **Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS**, Recharts for charts, lucide icons.
- **Prisma ORM** — SQLite for local development; the schema is PostgreSQL-compatible (see below).
- **Auth**: custom, server-side sessions. Passwords hashed with bcrypt (cost 12). Session tokens are random 256-bit values; only their SHA-256 hash is stored; httpOnly + SameSite cookies; "remember me" = 30-day sliding session, otherwise a browser-session cookie with 12-hour server expiry. Rate limiting on login/sign-up/reset. Password reset tokens are single-use, hashed, 1-hour expiry, and sign out all devices.
- **Authorization**: every API route resolves the user from the session and scopes every query by `userId`; resources fetched by id are ownership-checked. Account deletion cascades through every user-owned table.
- **AI**: Anthropic Claude via `@anthropic-ai/sdk`, server-side only (API key never reaches the browser). Structured outputs use forced tool calls; chat streams token-by-token. Every request includes the user's allergies/restrictions and the minor-safety rules; AI meal ideas are re-checked against the user's restrictions server-side before being shown.

### Key modules (`src/lib`)

| File | Purpose |
|---|---|
| `context.ts` | Loads a normalised view of a user (age, minor status, preferences, schedule, units). |
| `nutrition/targets.ts` | Mifflin–St Jeor energy, activity factors, protein/fat/fiber targets, hydration (National Academies), weight-management screening. Minors never get energy targets. |
| `nutrition/recipes.ts` | 48-recipe library with ingredients, steps, portions, estimated nutrition, benefits, swaps. Allergens, meats, food groups and preference keys are derived from ingredients. |
| `nutrition/planner.ts` | Hard filters (allergies, intolerances, restrictions, diet, meats, dislikes, equipment, blocked meals) + scoring (likes, prep time vs. available time, workday/school/weekend, packable lunches, budget, training timing, goals, variety, rejection memory) + explanations. |
| `grocery.ts` | Aggregates the week's plan into a categorised list (unit normalisation, household scaling, conflict filtering), preserving checked/at-home/price/edits on refresh. |
| `tracking.ts` | Transparent 100-point nutrition score, habits, supportive streaks (rest days count, one missed day per week forgiven). |
| `fitness.ts` | Builds the training week from available days, sport commitments, equipment, level, goals and injuries. |
| `reminders.ts` | Schedule-derived reminders, quiet hours, daily caps, time-zone aware firing. |
| `report.ts` | Weekly Review data (only from logged data; missing data is reported as unavailable) + AI/rule-based recommendations. |
| `engagement.ts` | Challenges (progress computed from logs), achievements, notifications. |
| `fitbit.ts` | OAuth 2.0 + PKCE, encrypted tokens, sync of steps/active minutes/resting HR/sleep/exercise. |

## Health platform integrations — what is and isn't possible

| Platform | Status | Why |
|---|---|---|
| **Fitbit** | Implemented (OAuth 2.0 Web API) | Has a public web API. Requires `FITBIT_CLIENT_ID/SECRET`. |
| **Apple Health** | Not possible from a web app | HealthKit has no web API; data can only be read by a native iOS/watchOS app. |
| **Google Health Connect** | Not possible from a web app | On-device Android API only. (Google Fit REST APIs are shut down for new apps.) |
| **Samsung Health** | Not possible from a web app | No public web API; on Android it can share into Health Connect. |

A manual entry screen for steps, sleep, active minutes and heart rate is always available. Supporting Apple Health / Health Connect would require wrapping FuelWell in a native shell (e.g. Capacitor) with the respective native plugins.

## Notifications

Reminders are computed from each user's schedule and time zone, respect quiet hours and a daily cap, and are delivered as in-app notifications and (with permission) browser `Notification`s while the app is open. True background push when the app is closed requires Web Push: add a service worker, VAPID keys (`web-push`), a push-subscription table, and a scheduled job (cron) that calls the same `fireDue()` logic for every user.

## Moving to PostgreSQL / Supabase

1. In `prisma/schema.prisma` change `provider = "sqlite"` to `provider = "postgresql"`.
2. Set `DATABASE_URL` to your Postgres connection string (Supabase → Project settings → Database).
3. Run `npx prisma db push` (or create migrations with `prisma migrate dev`).

JSON-shaped fields are stored as text so the schema works unchanged on both databases. Authorization is enforced in the API layer; if you also expose tables directly through Supabase's REST API, enable Row Level Security with policies like `user_id = auth.uid()`.

## Safety & age-appropriate design

- Under-18 accounts: no calorie numbers, deficits, macro targets or weight-loss goals anywhere (removed server-side, not just hidden); fasting tracker disabled; workouts favour technique and supervision; supplement guidance requires parent/guardian + professional involvement.
- Weight-loss support for adults is gated by a health screening (eating-disorder history, pregnancy, low BMI, conditions without medical oversight) and never drops below estimated resting needs.
- The nutrition score rewards variety, produce, fiber, balance, protein, hydration and regular meals — never eating less; desserts don't lower it.
- No challenges or suggestions involving restriction, fasting, compensatory exercise or skipping meals.

## Scripts

- `npm run dev` — development server
- `npm run build && npm start` — production build
- `npm run typecheck` — TypeScript check
- `npm run db:studio` — browse the database
