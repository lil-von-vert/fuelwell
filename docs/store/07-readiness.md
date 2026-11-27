# Store readiness report — 2026-11-27

## Verdict: NOT READY

FuelWell now has real iOS and Android app projects with every screen built in, plus the main privacy fixes. Neither app has been compiled, installed or tested on a phone yet, and several required items need an adult account owner. Nothing has been submitted to either store.

## Blockers (must be done before submitting)

| # | Blocker | Who | Tracker |
|---|---|---|---|
| 1 | Developer accounts in an adult's name: Apple Developer Program ($99/year); Samsung commercial seller status (business details + bank info, required even for free apps) | Parent or guardian | A21, S1 |
| 2 | Password reset emails don't send on the live site (no email provider). Reviewers test "Forgot password". | You choose: buy a domain and use Resend, or another sender; I set it up | A3, X6 |
| 3 | Deploy the website changes (AI permission, privacy policy, `/api/reminders/native`, `/api/me` field). The apps call the live API, so they need these. | Your OK to deploy | A7, A9, S9 |
| 4 | Build and test on real devices: Android APK from GitHub Actions on a Galaxy phone (or Samsung Remote Test Lab); iOS on a Mac with Xcode 26 + iPhone/TestFlight | You + me | A1, A24–A26, S2–S6, S16 |
| 5 | Demo account for reviewers on the live site | Your OK to create it | A4, S8 |
| 6 | Texas age-assurance law: Apple Declared Age Range and Samsung Get Age Signals (needs native plugins; Apple's needs Xcode 26.2+) | Me, after a Mac/CI build works | A13, S13 |
| 7 | Decisions: app name (store title must match the name under the icon), bundle ID `com.fuelwellapp.app` (permanent), seller name vs the operator named in the policies | You (+ parent) | A22, A23, S6, H5, H6 |
| 8 | Legal name and contact email for the app build (GitHub variables `NEXT_PUBLIC_LEGAL_NAME`, `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_LEGAL_COUNTRY`), same as on Vercel | You (values), me (setup) | S7, S9 |
| 9 | Brute-force protection that works on serverless (sign-in and reset limits in the database) | Me | X5 |

## Done and checked

- AI features need explicit permission, enforced on the server; sheet, switch and fallbacks tested (A9, X8).
- No unavailable features shown (A6); developer-only messages removed from the screens.
- Privacy policy, delete-account text and refund page updated (A7, M3, M8). Account deletion tested (A8).
- Screen-reader labels on switches and reminder times.
- Phone app: bundled screens (build + browser check), native networking, reminders as local notifications, share-sheet export, back key, safe areas, icons, splash, Android permissions (camera; no exact alarms; no backups of the session), iOS permission texts, privacy manifest, iPhone portrait.
- Bundle safety check: no API code or secrets in the app files (X1).
- Store listings and reviewer notes drafted (`04-listing-apple.md`, `05-listing-samsung.md`).

## Not verified

- iOS compile (no Mac here): run `.github/workflows/ios.yml` by hand on GitHub. Android compiles: debug APK built on GitHub 2026-11-27, not yet installed on a phone.
- Sign-in through native networking (CapacitorHttp + CapacitorCookies) against the live API: needs a device.
- Reminder timing, notification taps, share sheet, camera prompts: need a device.

## Next steps in order

1. You: approve deploying the website changes, and say whether to commit and push (GitHub then builds the Android test APK).
2. Me: deploy, push, run the Android workflow, fix any compile errors.
3. You: install the test APK on an Android phone (or Remote Test Lab) and try the main flows; I fix what breaks.
4. Parent: create the Apple and Samsung developer accounts. You: pick the app name and email sender.
5. Me: email sender, demo account, database rate limits, age-signal plugins, then the iOS build on a Mac (or a signed CI setup).
6. Screenshots from the real apps, fill in the listings, submit to Samsung first (no Mac needed), then Apple.
