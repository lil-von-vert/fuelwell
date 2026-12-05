# Apple App Store submission package (draft)

Status: DRAFT. Fields marked **[confirm]** need the account owner's decision or a check inside App Store Connect. Nothing here has been submitted.

## App record

| Field | Draft | Limit / note |
|---|---|---|
| Name | FuelWell: Meals & Fitness **[confirm it's free in App Store Connect]** | 30 characters. "FuelWell" alone may be taken (H6). |
| Subtitle | Meal plans, water and workouts | 30 characters. |
| Bundle ID | com.fuelwellapp.app **[confirm]** | Can't change after the first upload. Set in `capacitor.config.ts`. |
| Primary category | Health & Fitness | |
| Secondary category | Food & Drink | |
| Price | Free, no in-app purchases | Matches the Refund Policy page. |
| Devices | iPhone only for version 1.0 **[confirm]** | Avoids iPad screenshots; the app still runs on iPad in iPhone mode (2.4.1). |
| Privacy Policy URL | https://fuelwell-lilac.vercel.app/privacy (or the custom domain once bought) | Live with the 2026-11-27 changes (deployed 2026-11-27). |
| Support URL | https://fuelwell-lilac.vercel.app/support | |
| Copyright | 2026 [legal operator name] **[confirm]** | Must match the seller and the Terms (H5). |

## Description (draft)

FuelWell builds a simple plan around your day: meals that fit your schedule and the foods you like, water goals, workouts and small habits that add up.

- Log food fast: search, enter a barcode, describe a meal or snap a photo
  (iPhone can't read barcodes with the camera in this version: WebKit has no barcode detector. Don't claim camera barcode scanning on iOS until the native barcode plugin (M5) is added.)
- See calories, carbs, fat and protein for what you eat
- A weekly meal plan with a grocery list that updates when you swap a meal
- Water tracking with reminders on your phone
- Workouts and rest days planned around school, work and training
- Weekly challenges and a Weekly Review of what went well
- An AI assistant for meal ideas and questions about food (optional; it only runs after you allow it)

Safe for teens: people aged 13–17 can log food and see its calories and nutrients, but get no daily calorie targets, weight-loss goals, calorie cuts or fasting tools.

FuelWell gives general wellness information, not medical advice, and is not a medical device. Numbers from photos and AI are estimates. Talk to a doctor or registered dietitian about medical conditions.

<!-- Wording rule (Apple 2.3.8): no "for kids" / "for children" anywhere in the metadata; "teens" is fine. -->

No ads. No tracking. Your data is never sold. Delete your account and all data anytime in Settings.

## Keywords (draft, 100 characters max)

`meal plan,food log,calorie,macro,water,hydration,workout,nutrition,habit,grocery,healthy,teen`

## Age rating **[answer in App Store Connect]**

FuelWell's own minimum age is 13 (Terms, sign-up date-of-birth check). Draft answers for the questionnaire:

- Violence, sexual content, profanity, horror, drugs, alcohol, gambling, contests: **None**.
- Medical or treatment information: **Infrequent** (general nutrition information; the app tells users to see a professional).
- Health or wellness topics: **Yes**.
- Unrestricted web access: **No**. User-generated content shared with others, messaging, chat with other users: **No**.
- Advertising: **No**.
- AI assistant / chatbot: **Yes** if asked (private chat with an AI about food and nutrition; it refuses medical diagnosis).
- Choose **13+** (Apple's tiers are 4+, 9+, 13+, 16+, 18+) so the store matches the app's own rule. Re-check every question against the live questionnaire; Apple added descriptors in November 2026.
- If asked about age assurance or parental controls: the app checks the birth date at sign-up, blocks under-13s, and applies teen rules on the server for ages 13–17. There are no parental controls. Declared Age Range (Texas) is not built yet (A13).

## App Privacy (nutrition label)

Use the answers in `03-data-inventory.md`. Summary: no tracking; data linked to the user, used for App Functionality only: contact info (name, email), health and fitness, photos (meal thumbnails), user content (AI chats, support messages), user ID, diagnostics. Nothing used for advertising or sold.

## Screenshots **[capture from the real app build]**

- iPhone 6.9" display (1320 × 2868 or 1290 × 2796), 3–10 images: Home, Log food, Scanner result, Meal plan, Water, Weekly Review, Settings → Data & privacy.
- Must show the real app (2.3.3). No device frames with fake content, no prices, no claims the app doesn't meet.

## Notes for the reviewer (App Review Information)

```
Sign-in: use the demo account below. [demo account not created yet — needs the owner's OK]

How to try the main features:
1. Home shows today's plan, food and water.
2. Log food (+ button → Add food): search "banana", pick a serving, save.
3. AI features are optional. The first AI action (Scan food, Describe a meal, the Assistant)
   shows a sheet explaining that the photo or text and a short profile summary go to
   Anthropic (Claude API). Nothing is sent until "Allow" is tapped. It can be turned off in
   Settings → Data & privacy → AI features.
4. Reminders: Settings → Notifications → Phone notifications. The permission prompt appears
   only when that switch is turned on.
5. Every AI answer (assistant, scan result, meal ideas, nutrition strategy, Weekly Review,
   event tips) has a "Report" link; reports are stored for the team to review.
6. Account deletion: Settings → Data & privacy → Delete account (password + typing DELETE).
   Data export: Settings → Data & privacy → Download my data (opens the share sheet).

The app is free, has no purchases, ads or tracking. Health numbers are labelled as estimates
and the app shows "not medical advice" notices. Users aged 13–17 never get daily calorie or macro
targets, weight-loss goals, calorie cuts or fasting (checked on the server). Under-13s cannot
sign up. A 13–17 user cannot change their birth date to 18 or older.

Contact: [owner's name, phone, email]
```

## Before submitting (from the tracker)

A1 Xcode build on a Mac · A3 password-reset email · A4 demo account · A13 Declared Age Range for Texas · A15 privacy manifest check · A16 permission strings · A21 developer account (adult) · A22 seller name · A23 app name · A24 screenshots.
