# Test record

Only tests that actually ran are listed as PASSED or FAILED. Everything that needs a phone, a Mac or the store consoles is NOT RUN.

## Ran on this laptop (Windows 11, local server, SQLite test database)

| Date | Test | How | Result |
|---|---|---|---|
| 2026-11-26 | Account deletion | Browser + API: wrong password refused, typed DELETE required, rows removed, login refused afterwards | PASSED |
| 2026-11-26 | Log out | Browser | PASSED |
| 2026-11-27 | AI permission: server refuses AI before consent | curl: scan, describe-a-meal, meal ideas, assistant → 403 `ai_consent_required` | PASSED |
| 2026-11-27 | AI permission: allow / withdraw | curl: PUT consent true → requests pass the gate; false → 403 again; signed out → 401; bad body → 400 | PASSED |
| 2026-11-27 | AI permission sheet | Browser: Describe a meal → sheet names Anthropic and what is sent; "Not now" → message, nothing sent; "Allow" → saved, request retried automatically (network order: 403, PUT 200, retry) | PASSED |
| 2026-11-27 | Settings switch for AI | Browser: switch on after Allow; turning it off → server reports `consent:false` | PASSED |
| 2026-11-27 | Onboarding without AI permission | API: finishing onboarding with AI configured but not allowed completes (200), plan uses built-in rules | PASSED |
| 2026-11-27 | Unavailable integrations hidden | API: `/api/integrations` → `{"providers":[]}` when Fitbit isn't set up | PASSED |
| 2026-11-27 | Switch labels for screen readers | Browser DOM: switch `aria-labelledby` resolves to "Allow AI features (Anthropic)" | PASSED |
| 2026-11-27 | Typecheck | `tsc --noEmit` on the whole project | PASSED |
| 2026-11-27 | App screens build (static export, no server code) | `node scripts/build-native.mjs --no-sync`: 36 screens, 162 files, bundle check found no API files or secrets | PASSED |
| 2026-11-27 | App bundle in a browser | Static server: welcome screen (no cookie banner), in-app navigation to sign-in, signed-in area shows "Can't reach FuelWell" when the API is blocked (browser CORS; the app uses native networking) | PASSED |
| 2026-11-27 | Website still builds | `next build`: 92 pages, middleware and the new `/api/reminders/native` route included | PASSED |
| 2026-11-27 | Phone reminder schedule | API with the local test account: switch off → no items; on → 56 items over 7 days, real meal names, none in quiet hours. First run dropped dinner when water filled the daily limit of 8; fixed (meals first), re-run keeps dinner | PASSED (after fix) |
| 2026-11-27 | Android compile | GitHub Actions run 45971726227: app screens built, Gradle `assembleDebug` succeeded, debug APK uploaded. The first run failed (`./gradlew` not executable when committed from Windows); fixed in 0cf5de8 | PASSED (after fix) |
| 2026-11-27 | Website deploy | Vercel deployment `dpl_9c9uLJ15yJX64i3ZGhA1kJvUyhLx` from a clean copy of 43129ac. Build log: database in sync (3 new empty columns), build passed. Live: `/`, `/login`, `/privacy`, `/terms`, `/sw.js`, `/offline.html`, `/manifest.webmanifest` return 200; `/api/me`, `/api/reminders/native`, `/api/ai-consent` return 401 when signed out (a made-up route returns 404); the privacy page names Anthropic; no runtime errors in the first hour | PASSED (signed-in flows on the live site not run) |
| 2026-11-27 | Native projects generated | `cap add android`, `cap add ios` (Capacitor 8.6.2, 6 plugins each) | PASSED (generation only; not compiled) |

## Not run yet (needs hardware or accounts)

| Test | Needs |
|---|---|
| Install, launch, sign in, every screen, rotation, back key (Samsung self-check) | Android phone or Samsung Remote Test Lab + the APK from GitHub Actions |
| Same on iPhone, VoiceOver, permission prompts | Mac with Xcode 26 + iPhone (or TestFlight) |
| Phone reminders fire at the right time, tap opens the right screen | Real phone |
| Data export share sheet | Real phone |
| Password-reset email | Email provider in production |
| Release build `debuggable=false` | Signed release APK |
