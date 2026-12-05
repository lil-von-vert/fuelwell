# FuelWell data inventory, permissions and privacy-label answers

Built from the Prisma schema (`prisma/schema.prisma`, 41 models), the API routes and the privacy policy on 2026-11-27. Updated 2026-12-04 (Agent 2): last name optional, security counters, content-report kinds, under-13 device gate, Google Play Data safety draft.

## Data inventory

| Data | Why | Where stored | Kept for | Shared with | Protection | How it's deleted |
|---|---|---|---|---|---|---|
| First name (last name optional), username, email | Account, sign-in, support replies | Postgres (Neon) | While account open | Email provider (reset codes only) | TLS in transit | Delete account (immediate cascade) |
| Date of birth | Age rules (13+ only; teen protections) | Postgres | While account open | — | TLS | Delete account |
| Password | Sign-in | Postgres (bcrypt hash only) | While account open | — | bcrypt | Delete account |
| Session tokens, device user-agent | Keep you signed in; session security | Postgres (SHA-256 hash of token) | Until sign-out or expiry | — | httpOnly Secure cookie | Sign out / delete account |
| Health info: allergies, intolerances, conditions, medications, injuries, height, weight, goal weight | Personalise the plan; allergy safety | Postgres | While account open | Anthropic: a short preference/restriction summary, only for AI features the user starts | TLS; explicit health consent at sign-up | Edit in Settings / delete account |
| Food log, meals, recipes, grocery lists | Core feature | Postgres | While account open | Anthropic: only the photo or text the user submits for a scan or AI idea | TLS | Edit/delete entries / delete account |
| Food photos | AI food scan | Full photo: not stored. Small thumbnail stored in Postgres (`FoodEntry.photoThumb`) | While account open | Anthropic (the photo, for that one scan) | TLS | Delete entry / delete account |
| Water, workouts, steps, habits, weight, fasting, events, challenges, scores | Core features | Postgres | While account open | Fitbit (only if the user connects it; not live in production) | Fitbit tokens encrypted with the server secret | Delete account / disconnect |
| AI assistant conversations | Chat history | Postgres | While account open | Anthropic (messages the user sends) | TLS | Delete a chat / delete account |
| Support messages, ratings | Reply to the user | Postgres (`SupportMessage`: name, email, topic, message) | As long as needed to handle; deleted with the account | Email provider (if replying by email) | TLS | Delete account (`api/account` deletes them) |
| Content reports on AI output | Review wrong/unsafe AI answers (Apple 1.2, Google AI-Generated Content) | Postgres (`ContentReport`: kind = assistant, scan, meal, strategy, weekly_review, event_tips or other; reason; optional details; excerpt of the AI text) | Until reviewed; deleted with the account (cascade) | — | TLS | Delete account |
| Security counters (rate limits) | Stop password guessing and spam | Postgres (`RateLimit`: SHA-256 hash of e.g. `login-ip:<IP>`, `login:<username/email>`, `signup:<IP>`, `support:<IP>`, `report:<user id>`; count; reset time) | Window of 10–60 min; expired rows are removed by a random clean-up, so a row can outlive its window | — | Key is hashed; no raw IP stored | Automatic |
| Under-13 sign-up gate | COPPA neutral age screen: keep sign-up blocked after an under-13 attempt | Device only: `fw_age_gate` cookie (httpOnly) + `localStorage` key with the date the person turns 13. The birth date itself is not stored on the server | Until that date (max 13 years) | — | — | Clears itself; clearing browser/app data removes it |
| Barcode numbers | Product lookup | Not stored as history | — | Open Food Facts (barcode number only) | TLS | — |
| Consent records (terms, health, guardian, AI) | Prove consent | Postgres | While account open | — | TLS | Delete account |
| Store age signal (planned, NOT built: R6/R7) | Texas app store law (Utah/Louisiana dates unverified) | Postgres (age category and date) | While account open | — | TLS | Delete account |

**Not collected:** location, contacts, microphone, advertising IDs, payment details, browsing history, analytics events.

**Third-party service providers:**
- Vercel (hosting)
- Neon (database)
- Anthropic (AI)
- Open Food Facts (barcodes)
- Fitbit (optional)
- Resend or an SMTP provider (email, once configured)

## Device permissions (native app plan)

| Permission | Used for | When asked | If denied |
|---|---|---|---|
| Camera (iOS `NSCameraUsageDescription`, Android `CAMERA`) | Food photo scan, barcode scan | Only when the user taps Scan or Barcode | Choose a photo, type the barcode, or search/describe the food |
| Photos (picker) | Pick an existing food photo | System picker, no library permission needed | Use the camera or type instead |
| Notifications (iOS alert permission, Android 13+ `POST_NOTIFICATIONS`) | Meal, water and workout reminders | Only when the user turns on a reminder | Reminders still show inside the app |
| Internet (Android, normal permission) | Talk to the FuelWell server | Install time (no prompt) | — |
| Samsung age signals (`com.sec.android.app.samsungapps.accesspermission.ASAA_PROVIDER.READ`) | Age category required by state law | No prompt (Galaxy Store provider) | App falls back to the birth date the user gave |

Not requested: location, contacts, microphone, Bluetooth, exact alarms, background location, tracking.

## Apple App Privacy answers (draft)

**Tracking:** No (no data is used for tracking; no ads; no data brokers).

| Apple data type | Collected | Linked to user | Used for tracking | Purposes |
|---|---|---|---|---|
| Contact Info → Name | Yes | Yes | No | App Functionality |
| Contact Info → Email Address | Yes | Yes | No | App Functionality |
| Health & Fitness → Health | Yes | Yes | No | App Functionality |
| Health & Fitness → Fitness | Yes | Yes | No | App Functionality |
| User Content → Photos or Videos | Yes | Yes | No | App Functionality |
| User Content → Customer Support | Yes | Yes | No | App Functionality |
| User Content → Other User Content (food logs, AI chats) | Yes | Yes | No | App Functionality |
| Identifiers → User ID | Yes | Yes | No | App Functionality |
| Diagnostics → Other Diagnostic Data (session device type) | Yes | Yes | No | App Functionality (security) |
| Other Data → Other Data Types (date of birth, store age category) | Yes | Yes | No | App Functionality |
| Location, Contacts, Financial, Browsing/Search History, Usage Data, Sensitive Info, Purchases, Device ID | No | — | — | — |

Re-check these answers whenever a new SDK or feature is added. Apple requires the label to stay accurate.

## Google Play Data safety answers (draft)

Source rules: https://support.google.com/googleplay/android-developer/answer/10787469. Anthropic, Vercel and Neon process data on FuelWell's behalf (service providers), so the draft answers "collected", not "shared" (Google's definition of sharing excludes service providers; confirm wording in Play Console).

- Does the app collect or share user data? **Yes, collects.** Shared: **No**.
- Is all data encrypted in transit? **Yes** (HTTPS only; cleartext blocked).
- Is any data collected only on the device and never sent? The under-13 gate cookie stays on the device; it is not collected.
- Can users request deletion? **Yes**: in-app (Settings → Data & privacy → Delete account) and web link `https://<site>/delete-account` (must be deployed first; returned 307 on 2026-12-04).

| Play data type | Collected | Required/optional | Purposes |
|---|---|---|---|
| Personal info → Name | Yes | Required (first name; last name optional) | App functionality, Account management |
| Personal info → Email address | Yes | Required | Account management, App functionality |
| Personal info → User IDs | Yes | Required | Account management |
| Personal info → Other info (date of birth) | Yes | Required | App functionality (age protections) |
| Health and fitness → Health info | Yes | Optional | App functionality |
| Health and fitness → Fitness info | Yes | Optional | App functionality |
| Photos and videos → Photos | Yes (thumbnail kept; full photo sent to Anthropic for the scan only, with AI consent) | Optional | App functionality |
| Messages → Other in-app messages (AI chat, support messages, content reports) | Yes | Optional | App functionality, Customer support |
| App activity → Other user-generated content (food logs, plans, events) | Yes | Optional | App functionality |
| App info and performance → Diagnostics | No (only a user-agent string per session, for session security; declare under Device or other IDs = No) | — | — |
| Device or other IDs | No (IP addresses are only used as hashed rate-limit keys; confirm whether Play treats this as collection) | — | Fraud prevention, security |
| Location, Financial info, Contacts, Calendar, Audio, Files, Web browsing, App interactions analytics | No | — | — |
