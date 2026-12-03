# Samsung Galaxy Store submission package (draft)

Status: DRAFT. Fields marked **[confirm]** need the account owner's decision or a check in Seller Portal. Nothing here has been submitted.

## Before registering the app

1. **Commercial seller status** (S1): Galaxy Store requires it even for free apps. An adult completes it in Seller Portal (business or DBA details and bank information).
2. **Release build** (S2, S3): an APK, or an AAB with Galaxy Store-managed signing. It must be a release build (`debuggable=false`), signed with a key that the owner keeps safe. Losing the key means you can't update the app.
3. **Age signals for Texas** (S13): Samsung's Get Age Signals API. Not added yet (C5).

## App information

| Field | Draft | Note |
|---|---|---|
| App title | FuelWell: Meals & Fitness **[confirm]** | Must match the name shown under the icon on the phone (S6). Set `appName` in `capacitor.config.ts` to match. |
| Package name | com.fuelwellapp.app **[confirm]** | Same as `appId`; can't change after release. |
| Category | Health & Fitness **[confirm the exact category list in Seller Portal]** | |
| Price | Free, no in-app items | |
| Countries | At least 2, English description **[confirm]** | Self-check list asks for English if more than one country. |
| Privacy policy URL | https://fuelwell-lilac.vercel.app/privacy | Also shown inside the app (S9). |
| Support email | [operator's contact email] **[confirm]** | Same as `NEXT_PUBLIC_CONTACT_EMAIL`. |

## Description

Use the same text as the Apple draft (`04-listing-apple.md`), with one change: on Android, barcode scanning with the camera works (Android's WebView has a barcode detector), so this line can read "search, scan a barcode, describe a meal or snap a photo". Check this on the test phone before claiming it.

Galaxy Store's health rule (Guide 2.3.4): the description and the app must say that health information can be inaccurate. The description's last paragraph and the in-app notices cover this (S10).

## Age rating **[answer in Seller Portal]**

The app's own minimum age is 13. Content: no violence, sexual content, gambling, user-to-user messaging or ads; general nutrition information; an optional private AI assistant. Pick the lowest Galaxy Store rating that is at least 13 years and matches these answers; confirm against Seller Portal's rating guide.

## Screenshots **[capture from the real Android build]**

4–8 phone screenshots from a real Galaxy device or Remote Test Lab: Home, Log food, Scanner, Meal plan, Water, Weekly Review, Settings → Data & privacy. Must match what the app actually shows (Guide 1.3.3).

## Notes for the reviewer (Seller Portal "Comments to certification team")

```
Test account: [demo account not created yet — needs the owner's OK]

FuelWell is free with no purchases or ads. Main flows:
- + button → Add food → search "banana" → save.
- Scan food / Describe a meal / Assistant are optional AI features. The first use shows a
  permission sheet (photo or text and a short profile summary go to Anthropic's Claude API).
  Nothing is sent until "Allow". Turn off in Settings → Data & privacy.
- Reminders: Settings → Notifications → Phone notifications (Android asks for notification
  permission only then).
- Back key: closes an open sheet, goes back a screen, and leaves the app from the first screen.
- Delete account: Settings → Data & privacy → Delete account. Download my data opens the
  share sheet.
Health numbers are labelled as estimates; the app says it is not medical advice.
```

## Pre-launch self-check (from Samsung's list)

| Check | Status |
|---|---|
| Installs and launches without errors | NOT STARTED (needs the release APK on a device) |
| No force-closes, including back key and sharing | NOT STARTED |
| Display correct, including rotation | NOT STARTED (portrait on phones) |
| Name and icon match the listing | NOT STARTED |
| Description and screenshots accurate | NOT STARTED |
| Test account provided | NEEDS INFORMATION |
| Privacy policy in the app and in Seller Portal | IN PROGRESS (updated policy live since 2026-11-27; add the URL in Seller Portal) |
| `debuggable=false` | NOT STARTED (check the release build's manifest) |
