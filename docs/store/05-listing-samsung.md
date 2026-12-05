# Android store submission packages: Samsung Galaxy Store and Google Play (draft)

Google Play is the primary Android store (it covers Samsung phones). Its listing is in the "Google Play listing" section at the end. The Galaxy Store sections below are kept in case the Galaxy Store is still wanted.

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

## Google Play listing (draft, added 2026-12-04)

Status: DRAFT. Nothing submitted. Specs from https://support.google.com/googleplay/android-developer/answer/9866151.

| Field | Draft | Limit / note |
|---|---|---|
| App name | FuelWell: Meals & Fitness **[confirm]** | 30 characters |
| Short description | Meal plans, food log, water and workouts that fit your day. | 80 characters (this is 59) |
| Category | Health & Fitness | |
| Contact email | [operator's contact email] **[confirm]** | Shown publicly |
| Privacy policy URL | https://fuelwell-lilac.vercel.app/privacy | |
| Account deletion URL (Data safety) | https://fuelwell-lilac.vercel.app/delete-account | Must be deployed first (307 on 2026-12-04) |
| Ads | No ads | |
| Price | Free, no in-app purchases | |
| App icon | 512 × 512, 32-bit PNG, ≤ 1024 KB | |
| Feature graphic | 1024 × 500 (required) | No child-appealing art (audience is 13+) |
| Phone screenshots | 2–8, 9:16, e.g. 1080 × 1920, real app only | Home, Log food, Scanner result, Meal plan, Water, Weekly Review |

**Full description:** use the Apple text (`04-listing-apple.md`), with "scan a barcode" allowed on Android once checked on a device. It must keep the last paragraph: general wellness information, not medical advice, not a medical device, estimates only, talk to a doctor (Google health content policy: https://support.google.com/googleplay/android-developer/answer/13996367). No "for kids" wording.

**Health apps declaration** (Play Console → App content; https://support.google.com/googleplay/android-developer/answer/14738291): Activity and Fitness; Nutrition and Weight Management. Not: Medical, Health research, Health Connect (not used), Clinical.

**Target audience:** 13–15, 16–17, 18+. Not designed for children under 13. Teen rules: no risky challenges (FuelWell challenges are water/activity/vegetable habits), no addictive mechanics, no purchases.

**Content rating (IARC):** no violence, sexual content, profanity, drugs, gambling; no user-to-user communication; no location sharing; no purchases. Mention the private AI assistant if asked. Pick the questionnaire category that the Play Console help suggests for health and fitness apps **[confirm in Play Console]**.

**Other App content declarations (Play Console → App content):**

| Declaration | Answer |
|---|---|
| Ads | No, the app has no ads |
| Advertising ID | Not used (check the merged release manifest has no `com.google.android.gms.permission.AD_ID`) |
| Financial features | None |
| Government app | No |
| News app | No |
| Health apps | See above |
| Data safety | See `03-data-inventory.md` |
| Target audience and content | 13–15, 16–17, 18+; the store listing does not appeal to children |

**Teen rules to state if Play asks (Families / teen review):** under-13s cannot sign up; ages 13–17 can log food and see its calories but get no daily calorie or macro targets, weight-loss goals, calorie cuts or fasting, all enforced on the server.

**AI-generated content** (https://support.google.com/googleplay/android-developer/answer/13985936): every AI output has an in-app "Report" link (assistant, scan, meal ideas and AI meals in the plan, nutrition strategy, Weekly Review, event tips). Someone must read `ContentReport` rows regularly (human process).

**Data safety:** answers in `03-data-inventory.md` → "Google Play Data safety answers".

**App access (reviewer login):** same demo account and steps as the Apple reviewer notes. [demo account not created yet — needs the owner's OK]
