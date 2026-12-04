# Store readiness report — 2026-11-27 (blockers updated 2026-12-04 for Google Play)

## Verdict: NOT READY

FuelWell now has real iOS and Android app projects with every screen built in, plus the main privacy fixes. The website changes the apps depend on are live (deployed 2026-11-27). The Android app compiles on GitHub; the iOS app hasn't been compiled, and neither app has been installed or tested on a phone yet. Several required items need an adult account owner. Nothing has been submitted to either store.

## Blockers (must be done before submitting)

| # | Blocker | Who | Tracker |
|---|---|---|---|
| 1 | Developer accounts in an adult's name: Apple Developer Program ($99/year); Google Play Console ($25 one-time); Samsung commercial seller status (business details + bank info, required even for free apps) | Parent or guardian | A21, G1, S1 |
| 1b | Google Play closed test: 12 testers opted in for 14 days in a row before the app can go public (new personal accounts) | You (find testers), me (set up the test track) | G2 |
| 2 | Password reset emails don't send on the live site (no email provider). Reviewers test "Forgot password". | You choose: buy a domain and use Resend, or another sender; I set it up | A3, X6 |
| 3 | Build and test on real devices: Android APK from GitHub Actions on a Galaxy phone (or Samsung Remote Test Lab); iOS on a Mac with Xcode 26 + iPhone/TestFlight | You + me | A1, A24–A26, S2–S6, S16 |
| 4 | Demo account for reviewers on the live site | Your OK to create it | A4, S8 |
| 5 | Texas age-assurance law: Apple Declared Age Range and Samsung Get Age Signals (needs native plugins; Apple's needs Xcode 26.2+) | Me, after a Mac/CI build works | A13, S13 |
| 6 | Decisions: app name (store title must match the name under the icon), bundle ID `com.fuelwellapp.app` (permanent), seller name vs the operator named in the policies | You (+ parent) | A22, A23, S6, H5, H6 |
| 7 | Legal name and contact email for the app build (GitHub variables `NEXT_PUBLIC_LEGAL_NAME`, `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_LEGAL_COUNTRY`), same as on Vercel | You (values), me (setup) | S7, S9 |
| 8 | Brute-force protection that works on serverless: built and tested locally 2026-12-04, needs a deploy | Me, after your OK | X5 |
| 9 | Upload key for signing release builds (one key for Google Play and Galaxy Store), saved as GitHub secrets and backed up | You (keep the backup), me (create it) | G3, S2 |

## Done and checked

- AI features need explicit permission, enforced on the server; sheet, switch and fallbacks tested (A9, X8).
- No unavailable features shown (A6); developer-only messages removed from the screens.
- Privacy policy, delete-account text and refund page updated (A7, M3, M8). Account deletion tested (A8).
- Screen-reader labels on switches and reminder times.
- Phone app: bundled screens (build + browser check), native networking, reminders as local notifications, share-sheet export, back key, safe areas, icons, splash, Android permissions (camera; no exact alarms; no backups of the session), iOS permission texts, privacy manifest, iPhone portrait.
- Bundle safety check: no API code or secrets in the app files (X1).
- Store listings and reviewer notes drafted (`04-listing-apple.md`, `05-listing-samsung.md`).
- Website deployed 2026-11-27: AI permission, updated privacy policy, phone-reminder schedule, the `/api/me` setup flag, icons and offline page. Database columns added; live pages and new routes answer; no server errors in the first hour.

## Not verified

- iOS compile (no Mac here): run `.github/workflows/ios.yml` by hand on GitHub. Android compiles: debug APK built on GitHub 2026-11-27, not yet installed on a phone.
- Sign-in through native networking (CapacitorHttp + CapacitorCookies) against the live API: needs a device.
- Reminder timing, notification taps, share sheet, camera prompts: need a device.

## Next steps in order

1. You: install the test APK on an Android phone (or Remote Test Lab) and try the main flows; I fix what breaks.
2. Parent: create the Apple and Samsung developer accounts. You: pick the app name and email sender.
3. Me: email sender, demo account, database rate limits, age-signal plugins, then the iOS build on a Mac (or a signed CI setup).
4. Screenshots from the real apps, fill in the listings, submit to Samsung first (no Mac needed), then Apple.
