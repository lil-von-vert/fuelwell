# FuelWell: Apple App Store and Samsung Galaxy Store audit

Audit date: 2026-11-27. Rules were checked against official Apple and Samsung pages on that date (sources at the bottom).

**Verdict: NOT READY** for either store. The main blockers are listed under CRITICAL below.

---

## 1. What FuelWell is today

| Area | Finding |
|---|---|
| App type | Responsive **web app / PWA** at https://fuelwell-lilac.vercel.app. **No native iOS or Android project exists.** |
| Frontend | Next.js 15 (App Router), React 19, TypeScript, Tailwind. 33 pages: 24 client pages that load data from the app's own JSON API, and 9 server-rendered pages (landing, onboarding gate, signed-in layout gate, reset redirect, 5 legal pages). No dynamic page routes, no server actions. |
| Backend | About 70 Next.js API route handlers. Prisma 6. Postgres (Neon) in production, SQLite locally. Hosted on Vercel. |
| Accounts | Own email/username and password (bcrypt). Random session token in an httpOnly, SameSite=Lax, Secure cookie, with only its SHA-256 hash stored. Optional "remember me". 6-digit email reset code (5 tries per code, rate-limited). |
| External services | Anthropic Claude API (photo/description food scan, AI meal ideas, assistant chat, event plans) · Open Food Facts (barcode number only) · Fitbit OAuth (optional; **not configured in production**) · email via Resend or SMTP (**not configured in production**) · Vercel · Neon. |
| Not present | Payments, subscriptions, ads, analytics/tracking SDKs, location, contacts, microphone, Bluetooth, social/public sharing. |
| Device features | Camera through web APIs (food photos via `getUserMedia` or file input; barcodes via `BarcodeDetector`, which iOS web views don't have). Notifications through the browser Notification API while the app is open. |
| Data rights | In-app export (JSON download) and in-app account deletion (password plus typing DELETE; all user tables cascade). |
| Minors | Sign-up is blocked under 13. Users aged 13 to 17 need a guardian-consent tick and get protections: no weight-loss goals, calorie cuts or fasting. |

## 2. What already works (with evidence)

- Sign up, log out, log in, wrong-password and missing-DELETE blocks, and real deletion with no leftover rows: tested locally on 2026-11-26 (see `06-test-record.md`).
- Live AI food scan for a teen account shows real calories: confirmed by the owner on the live site on 2026-11-26.
- Food logging, Home totals, onboarding (adult and age-15 paths), Settings, Challenges and Statistics: tested locally on 2026-11-26.
- Estimates are labelled as estimates, the assistant says it is not a substitute for a doctor, and Settings → "How numbers work" says values are for general wellness, not medical advice.
- Privacy policy, terms, cookies, refunds, accessibility and support pages exist and are reachable without signing in.
- PNG and maskable icons, manifest and offline page (commit f5ba519) were deployed on 2026-11-27.

## 3. Findings

### CRITICAL: must be fixed before submitting

| ID | Store | Finding | Rule | Fix |
|---|---|---|---|---|
| C1 | Both | No native binaries. Apple needs an Xcode 26 / iOS 26 SDK build (required since 2026-04-28). Samsung needs an APK or AAB. | Apple upcoming requirements · Samsung Seller Portal | Build a native app with Capacitor 8 (see section 5). |
| C2 | Both | A plain website in a web view risks rejection as a "repackaged website". | Apple 4.2 · Samsung 1.2.1–1.2.3 | Bundle the app's screens inside the app (no remote-URL shell). Add real native features: reminders via local notifications, native camera and barcode scanner, share sheet, offline state, and the Android back button. |
| C3 | Apple (and good practice for both) | Food photos, descriptions and a profile summary are sent to a third-party AI (Anthropic) without a separate, explicit permission. | Apple 5.1.2(i) (explicitly includes third-party AI) · Samsung 3.1 | Ask for explicit AI permission before first use, enforce it on the server, and let users withdraw it in Settings. |
| C4 | Both | "Forgot password" can't send codes in production because no email provider is configured, so it's a broken feature. | Apple 2.1 · Samsung 1.1 | Needs a sender: a domain plus Resend, or an SMTP mailbox. **NEEDS INFORMATION** from the owner. |
| C5 | Both | The Texas App Store Accountability Act applies to new Texas accounts from 2026-06-04. Apps must get the user's age category from the store (Apple Declared Age Range API, Samsung Get Age Signals) and respect parental consent. Utah and Louisiana follow. FuelWell accepts 13–17-year-olds. | Apple news 2026-06-03 and age-assurance page · Samsung Get Age Signals | Native age-signal check at launch, sent to the server. The server applies teen protections from the store's answer and blocks under-13s. Handle consent revocation. |
| C6 | Both | Developer accounts must be held by an adult. Apple's program needs a legal adult (parent or guardian) and costs $99 a year. Samsung needs **commercial seller status even for free apps**, which takes business verification (D-U-N-S or a DBA) and bank details. | Apple enrollment · Samsung "Prepare" page | **Owner action** (a parent). |
| C7 | Both | There's no reviewer demo account. Reviewers must be able to sign in, and the backend must be live during review. | Apple 2.1 · Samsung self-check | Create a dedicated demo account on the live site. **Needs the owner's OK.** |
| C8 | Apple | Building, signing and uploading for iOS needs macOS with Xcode 26. | Apple upcoming requirements | Use a Mac, or a cloud Mac build (GitHub Actions macOS runner). **NEEDS INFORMATION.** |

### HIGH: significant rejection or security risk

| ID | Store | Finding | Fix |
|---|---|---|---|
| H1 | Both | Integrations that don't work are shown: Fitbit with a "server administrator needs to add…" message, and Apple Health, Health Connect and Samsung Health as "unavailable". This looks unfinished (Apple 2.1 / 2.3.1). | Hide integrations that aren't available. |
| H2 | Both | Reminders use the browser Notification API, which iOS app web views don't support. | Native local notifications built from the user's reminder schedule. |
| H3 | Both | "Download my data" is a plain link to `/api/account/export`, which won't work inside a bundled app. | Native save/share of the export file. |
| H4 | Both | 14 hard page reloads (`window.location.href = …`) assume a web server. | One navigation helper that does in-app navigation in the native app. |
| H5 | Both | The legal pages name an individual operator. The store seller will be the adult account holder or a business, and the names must match. | **NEEDS INFORMATION.** |
| H6 | Both | Name availability: "FuelWell" may already be in use on the stores, and fuelwell.com, .app and .co belong to others. | Check names in App Store Connect and Seller Portal, and consider a subtitle. **NEEDS INFORMATION.** |
| H7 | Both | The privacy policy doesn't yet cover the AI permission choice, app permissions (camera, notifications) or store age signals. | Update the policy. |
| H8 | Both | The cookie banner and the service worker are web-only. | Turn them off in the native build. |

### MEDIUM

| ID | Finding | Fix |
|---|---|---|
| M1 | Login, sign-up and reset rate limits are kept in memory per server instance, which is weak on serverless. | Database-backed limiter for auth endpoints. |
| M2 | No Content-Security-Policy header. | Add a tested CSP. |
| M3 | The delete dialog doesn't mention how long host backups keep data. | Add one sentence (Apple 5.1.1(v) asks apps to say what's retained). |
| M4 | No crash or error reporting for the native app. | Recommended. |
| M5 | iPhone web views can't scan barcodes (no `BarcodeDetector`), so users have to type the number. | Native barcode scanner. |
| M6 | Android back button, safe areas, keyboard and status bar need native handling. | Capacitor App, Keyboard and StatusBar plugins. |
| M7 | VoiceOver and TalkBack haven't been tested on real devices. | Device testing by the owner. |
| M8 | The Refund Policy page describes refunds in an app that has nothing to buy. | Say clearly that there are no paid features. |

### LOW

- L1: No dark mode (optional).
- L2: English only. Samsung needs English when distributing to 2+ countries, so this is fine.
- L3: The iPad layout is not tuned. Plan to ship as an iPhone app, which still runs on iPad.
- L4: Apple Health and Health Connect sync would add native value (future version).

### Fixed so far (website part deployed 2026-11-27; app changes still need device tests)

| Finding | What changed | Evidence |
|---|---|---|
| C3 | AI features need explicit permission, enforced on the server; a sheet asks before the first AI request; a switch in Settings → Data & privacy turns it off. | curl and browser tests, 2026-11-27 (tracker A9, X8). |
| H1 | Only integrations that really work are listed (Fitbit when set up or connected). | Local API test, 2026-11-27 (tracker A6). |
| H4 | Page changes go through one helper (`go()` in `src/lib/client.ts`) so they can work inside the phone app. | Typecheck passes. |
| H7 | Privacy policy covers AI permission, phone permissions and store age signals. | `src/app/privacy/page.tsx`. |
| M3 | The delete dialog says backups expire on their own within the host's normal backup period. | `src/app/(app)/settings/page.tsx`. |
| M7 (part) | Every switch and reminder time has a spoken label for VoiceOver and TalkBack. | DOM check in the browser, 2026-11-27. |
| M8 | Refund page says FuelWell is free and nothing is sold; names all three stores for any future purchases. | `src/app/refunds/page.tsx`. |
| C2 (part) | Capacitor 8.6.2 iOS and Android projects with every screen bundled (`scripts/build-native.mjs`), FuelWell icons and splash, native networking to the API. | Static build and browser check 2026-11-27. Native compile not run (no Mac/Android SDK here). |
| H2 | Phone reminders are real local notifications, scheduled from `/api/reminders/native` (same days, quiet hours and daily limit). | Typecheck; device test pending. |
| H3 | Data export in the app saves a JSON file and opens the share sheet. | Typecheck; device test pending. |
| H8 | Cookie banner and service worker are off in the app. | Static build check 2026-11-27 (no banner on the welcome screen). |
| M6 | Android back key handling; status-bar and home-indicator space on headers and sheets. | Code; device test pending. |

## 4. Not applicable (and why)

- **In-app purchases and subscriptions:** there's nothing to buy. If paid features are ever added, they must use Apple IAP and Samsung IAP.
- **App Tracking Transparency:** there are no ads, tracking or third-party analytics.
- **Sign in with Apple:** only needed when third-party or social sign-in is offered (Apple 4.8). FuelWell uses its own accounts.
- **User-generated content moderation (Apple 1.2):** there's no public posting, messaging or social feature. AI chats are private to the user.
- **Location, contacts, microphone, Bluetooth, background audio:** not used.

## 5. Architecture decision for the store apps

**Capacitor 8** wraps the app in native iOS and Android projects. The app's screens are **built into the app** using a static export of the Next.js pages. Only the API stays on the server (`https://fuelwell-lilac.vercel.app/api`).

- **Why not a remote-URL web view:** Capacitor documents `server.url` as not meant for production, and Apple 4.2 rejects repackaged websites.
- **Why not React Native or Flutter:** 24 of 33 pages already talk to the server only through the JSON API. A rewrite would throw away a working, tested product for no compliance gain.
- **Networking:** the native HTTP layer (CapacitorHttp) is used for API calls. It keeps the session cookie in the native cookie store, so no cross-site cookie or CORS problems.
- **Native features:**
  - Local notifications for reminders.
  - Camera and barcode scanning.
  - Share sheet for data export.
  - Haptics.
  - Network status / offline screen.
  - Android back button, status bar, keyboard and splash.
  - Store age signals (Apple Declared Age Range, Samsung Get Age Signals).
- **Builds:** Capacitor 8 needs Node 22+, Xcode 26+ (iOS 15+ deployment target), Android API 36 compile/target with minimum API 24, and JDK 21. Android can be built on GitHub Actions (Linux). iOS needs macOS (a Mac or a GitHub Actions macOS runner) plus the adult account holder's Apple signing.

## Sources

- Apple App Review Guidelines (page updated 2026-10-16): https://developer.apple.com/app-store/review/guidelines/
- Apple account deletion guidance: https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion
- Apple upcoming requirements (Xcode 26 since 2026-04-28; iOS 13+ target since 2026-09-09; age ratings since 2026-01-31): https://developer.apple.com/news/upcoming-requirements/
- Apple, Update for Apps Distributed in Texas (2026-06-03): https://developer.apple.com/news/?id=sg176nne
- Apple, Next steps for apps distributed in Texas: https://developer.apple.com/news/?id=2ezb6jhj
- Apple age assurance: https://developer.apple.com/support/age-assurance
- Apple app privacy details: https://developer.apple.com/app-store/app-privacy-details/
- Apple privacy manifests: https://developer.apple.com/documentation/bundleresources/adding-a-privacy-manifest-to-your-app-or-third-party-sdk
- Samsung, Prepare (commercial seller status): https://developer.samsung.com/galaxy-store/prepare.html
- Samsung self-check list: https://developer.samsung.com/galaxy-store/self-check-list-galaxy.html
- Samsung App Distribution Guide: https://developer.samsung.com/galaxy-store/distribution-guide.html
- Samsung, Launch (binary, test accounts, review): https://developer.samsung.com/galaxy-store/launch.html
- Samsung Get Age Signals API: https://developer.samsung.com/galaxy-store/galaxy-store-content-provider-api/get-age-signals.html
- Capacitor 8 upgrade guide: https://capacitorjs.com/docs/updating/8-0
