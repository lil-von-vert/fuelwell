# FuelWell compliance tracker

Last updated: 2026-12-04. M = mandatory rule, R = recommended.

Statuses: NOT STARTED · IN PROGRESS · NEEDS INFORMATION · FAILED · PASSED · NOT APPLICABLE.

PASSED is used only when there is real evidence (a test that ran, or code that was read). Finding IDs (C1, H2 and so on) refer to `01-audit.md`.

## Apple App Store

| ID | Requirement | Source | M/R | Status | Evidence / next step |
|---|---|---|---|---|---|
| A1 | Built with Xcode 26 and the iOS 26 SDK; deployment target iOS 13 or later | Apple upcoming requirements | M | IN PROGRESS | iOS project generated 2026-11-27 (Capacitor 8.6.2, Swift Package Manager, deployment target iOS 15.0). Needs a Mac or `.github/workflows/ios.yml` (compile check, not run yet) and Xcode 26 for the upload (C8). |
| A2 | More than a repackaged website | Guideline 4.2 | M | IN PROGRESS | All 36 screens are bundled in the app (static export, checked 2026-11-27: loads and navigates offline from the server). Native features: phone reminders (local notifications), share-sheet data export, Android back key, splash, system bars, camera. Apple decides at review; more native features (barcode, Apple Health) would strengthen it. |
| A3 | No broken features (password reset email) | 2.1 | M | NEEDS INFORMATION | Production has no email provider (C4). |
| A4 | Demo account and a live backend during review | 2.1 | M | NEEDS INFORMATION | Needs the owner's OK to create (C7). |
| A5 | Metadata and screenshots show the real app | 2.3, 2.3.7 | M | NOT STARTED | Drafts go in `04-listing-apple.md`. |
| A6 | No unfinished or unavailable features shown | 2.1, 2.3.1 | M | PASSED | Fixed 2026-11-27 (H1): `/api/integrations` lists only Fitbit, and only when it is set up or connected; Settings hides "Connected apps" when the list is empty. Local API test returned `{"providers":[]}`. Live on the website since 2026-11-27. |
| A7 | Privacy policy in the app and in App Store Connect | 5.1.1(i) | M | IN PROGRESS | Policy updated 2026-11-27 (H7): AI permission, phone permissions, store age signals. Linked in the app. Live on the website since 2026-11-27. Still to do: enter the URL in App Store Connect. |
| A8 | Account deletion inside the app | 5.1.1(v) | M | PASSED | Settings → Data & privacy → Delete account. Tested 2026-11-26: wrong password blocked, typed DELETE required, all rows removed, login rejected afterwards. Retention sentence added later (M3). |
| A9 | Explicit permission before sharing personal data with a third-party AI | 5.1.2(i) | M | PASSED | Fixed 2026-11-27 (C3). Server: scan, describe-a-meal, meal ideas and assistant return 403 `ai_consent_required` until allowed; background tips fall back to built-in rules. Browser test 2026-11-27: sheet names Anthropic and what is sent; "Not now" sends nothing; "Allow" saves and retries; the Settings switch turns it off on the server. Onboarding still completes without permission. Live since 2026-11-27 (`/api/ai-consent` answers on the live site). |
| A10 | Health data not used for ads or marketing; not stored in iCloud | 5.1.3 | M | PASSED | Code review: no ad, analytics or tracking SDKs (package.json); data is stored only in the app's server database. |
| A11 | Accuracy disclaimers; reminders to check with a doctor | 1.4.1 | M | PASSED | Code review: "AI estimate" tags; assistant header says "Not a substitute for a doctor"; Settings → How numbers work says "estimates for general wellness, not medical advice". Re-check on device. |
| A12 | Minors: privacy policy covers them; no "for kids" wording | 5.1.4, 2.3.8 | M | IN PROGRESS | Policy section on under-13 and 13–17 exists. Listing text not written yet. |
| A13 | Texas age assurance: Declared Age Range, Significant Change API, consent revocation | Apple news 2026-06-03; age-assurance page | M (legal) | NOT STARTED | C5. Needs Xcode 26.2+ and a native plugin. |
| A14 | App Privacy details ("nutrition label") | App privacy details | M | IN PROGRESS | Answers drafted in `03-data-inventory.md`. |
| A15 | Privacy manifest (PrivacyInfo.xcprivacy), required-reason APIs | Privacy manifest docs | M | IN PROGRESS | `ios/App/App/PrivacyInfo.xcprivacy` added to the App target: no tracking; FileTimestamp C617.1 (Filesystem plugin), UserDefaults CA92.1; data types match `03-data-inventory.md`. Capacitor core ships its own. Check Xcode's privacy report on a Mac. |
| A16 | Clear permission prompts (camera, photos, notifications) | 5.1.1, HIG | M | IN PROGRESS | Info.plist has camera and photo texts. Notifications are asked only when "Phone notifications" is turned on; the camera only when the scanner opens. Needs a device test. |
| A17 | New age-rating questionnaire, including descriptors added 2026-11-16 | Apple age ratings | M | NOT STARTED | Draft answers in `04-listing-apple.md`. |
| A18 | Sign in with Apple | 4.8 | M | NOT APPLICABLE | Only own email/password accounts; no social sign-in. |
| A19 | In-app purchase rules | 3.1.1 | M | NOT APPLICABLE | Nothing is sold (code review: no payment code). |
| A20 | App Tracking Transparency | 5.1.2 | M | NOT APPLICABLE | No tracking or ads. |
| A21 | Apple Developer Program membership held by an adult ($99/yr) | Apple enrollment | M | NEEDS INFORMATION | C6: a parent or guardian enrolls. |
| A22 | Seller name matches the legal operator in the policies | 5.1.1, 2.3 | M | NEEDS INFORMATION | H5. |
| A23 | Unique app name | App Store Connect | M | NEEDS INFORMATION | H6. |
| A24 | Screenshots per current specs | Screenshot specs | M | NOT STARTED | Capture from the real app build. |
| A25 | Safe areas, touch targets, keyboard behaviour | HIG | R | IN PROGRESS | Top bars, sidebar, legal and sign-in headers and sheets now leave room for the status bar and home indicator (`env(safe-area-inset-*)`). iPhone portrait only. Needs a device check. |
| A26 | VoiceOver check | HIG accessibility | R | NOT STARTED | Needs a real iPhone. Code fix 2026-11-27: every switch and reminder time now has a spoken label. |

## Samsung Galaxy Store

| ID | Requirement | Source | M/R | Status | Evidence / next step |
|---|---|---|---|---|---|
| S1 | Commercial seller status (needed for free apps too) | Samsung Prepare | M | NEEDS INFORMATION | C6: D-U-N-S or DBA plus bank details, done by an adult. |
| S2 | Binary format: APK, or AAB (with Galaxy Store-managed signing) | Samsung Launch | M | IN PROGRESS | Android project generated (targetSdk 36, minSdk 24). `.github/workflows/android.yml` built a debug APK on GitHub on 2026-11-27 (run 45971726227). Release signing not set up yet (needs an upload key and secrets). |
| S3 | `debuggable=false` in the release build | Self-check list | M | NOT STARTED | Verify in the release APK manifest. |
| S4 | No install or launch errors; no force quit, including back key and sharing | Self-check; Guide 1.1 | M | IN PROGRESS | Back key: closes an open sheet, goes back, or minimises the app on the first screen (`native-bridge.tsx`). Device test needed. |
| S5 | Display correct, including rotation | Self-check; Guide 1.4.6 | M | IN PROGRESS | Portrait on phones (`screenOrientation`). Test on a device. |
| S6 | Registered name and icon match the device | Self-check | M | IN PROGRESS | FuelWell icons replace Capacitor's placeholders (`scripts/native-assets.mjs`). The name on the phone is "FuelWell": make the store title match, or change `appName` (H6). |
| S7 | Description and screenshots accurate; English for 2+ countries | Guide 1.3.3; self-check | M | NOT STARTED | `05-listing-samsung.md`. |
| S8 | Test account or self-test video for apps that need login | Self-check; Launch | M | NEEDS INFORMATION | C7. |
| S9 | Privacy policy shown in the app and its URL given at registration | Guide 3.1.2–3.1.3 | M | IN PROGRESS | Policy updated 2026-11-27 (same as A7). Live since 2026-11-27. Still to do: give the URL in Seller Portal. |
| S10 | Notice that health information could be inaccurate | Guide 2.3.4 | M | PASSED | Same evidence as A11. |
| S11 | Not mostly web clippings or links | Guide 1.2.3 | M | IN PROGRESS | Same as A2. |
| S12 | App must not update itself | Guide 1.1.8 | M | PASSED | Code review 2026-11-27: screens are bundled; the service worker is off in the app; the app downloads only data from the API, never code. |
| S13 | Get Age Signals for Texas (and later Utah and Louisiana) | Samsung Get Age Signals | M (legal) | NOT STARTED | C5. |
| S14 | Age rating and category at registration | Guide 1.3.6 | M | NOT STARTED | Draft in `05-listing-samsung.md`. |
| S15 | Intellectual property: no misused marks or content | Guide 4; self-check | M | IN PROGRESS | Original logo; Lucide icons (ISC licence); Inter font (OFL). Open Food Facts data is ODbL, so attribution needs checking. |
| S16 | Interruptions, sleep, earphones, battery and heat | Guide 1.4 | M | NOT STARTED | Needs a real Galaxy device or Remote Test Lab. |
| S17 | Target API level | Not stated by Samsung | R | PASSED | `android/variables.gradle`: targetSdk 36, compileSdk 36 (also meets Google Play's 2026 rule). |

## Google Play

Added 2026-12-04. Sources: Play Console Help (testing requirements for new personal accounts; account deletion requirements), Developer Program Policy.

| ID | Requirement | M/R | Status | Evidence / next step |
|---|---|---|---|---|
| G1 | Play Console developer account owned by an adult ($25 one-time, ID verification) | M | NEEDS INFORMATION | Same as C6: a parent or guardian creates it. An organization account (D-U-N-S) skips G2. |
| G2 | New personal accounts: closed test with at least 12 testers opted in for 14 days in a row before production access | M | NOT STARTED | Needs 12 real testers (family, friends, classmates' parents) who keep the app installed and use it. Plan ~3 weeks. |
| G3 | Upload an Android App Bundle (AAB), Play App Signing | M | IN PROGRESS | 2026-12-04: `android.yml` release run now builds a signed AAB (plus the Galaxy APK); versionCode = run number. Needs the upload key secrets. |
| G4 | Target API level (Android 15/16) | M | PASSED | targetSdk 36 (same as S17). |
| G5 | Account deletion inside the app and from a web page | M | IN PROGRESS | In app: A8. Web: public `/delete-account` page (2026-12-04, local test 200 signed out; linked from Privacy and Support). Not deployed yet. Enter the URL in Play Console → Data safety. |
| G6 | Data safety form | M | IN PROGRESS | Use the answers in `03-data-inventory.md`. |
| G7 | Health apps declaration | M | NOT STARTED | Fill in Play Console → App content. FuelWell: nutrition and fitness tracking, not a medical device, no Health Connect. |
| G8 | Content rating (IARC questionnaire), target audience and ads declaration | M | NOT STARTED | Target audience includes 13–17, so the Families/teen rules apply; no ads (A20). |
| G9 | Privacy policy URL in Play Console and in the app | M | IN PROGRESS | Same as A7. |
| G10 | Play Age Signals API for Texas | M (legal) | NOT STARTED | Same as C5/S13; native plugin needed. |
| G11 | Login details for app review | M | NEEDS INFORMATION | Same as C7 (demo account). |

## Security and privacy (both stores)

| ID | Requirement | M/R | Status | Evidence / next step |
|---|---|---|---|---|
| X1 | No secrets in the app bundle | M | PASSED | `scripts/build-native.mjs` fails the build if `out/` contains API files or secret names/keys; the 2026-11-27 build passed (162 files). It caught 4 developer messages naming the AI key, now replaced with plain text. |
| X2 | HTTPS only | M | PASSED | API base is https; Vercel serves only HTTPS. |
| X3 | Server-side authorisation on every user request | M | PASSED | Code review: user APIs go through `authed()`/`withCtx()` → `requireUser()`, and queries are scoped by `userId`. |
| X4 | Secure password storage | M | PASSED | bcrypt hashes (code review, `src/lib/auth.ts`). |
| X5 | Brute-force protection that works on serverless | M | IN PROGRESS | 2026-12-04: limits now counted in the database (`RateLimit` table, hashed keys; in-memory only as a fallback if the database is down). Local test: 8 wrong passwords answered 401, the 9th and 10th 429. Not deployed yet. |
| X6 | Account recovery works in production | M | FAILED | No email provider (C4). |
| X7 | Data export | R | IN PROGRESS | Website: file download. App: JSON file through the share sheet (`shareDataExport`). Device test needed. |
| X8 | Server enforcement of consent (AI) | M | PASSED | Every AI call checks `aiConsentAt` on the server (`requireAiConsent` in `src/lib/ai.ts`, plus `ctx.aiConsent` checks in the plan, report and event fallbacks). Tested with curl and in the browser 2026-11-27. |
