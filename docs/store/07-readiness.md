# Store readiness report — 2026-12-05

## Verdict: NOT READY FOR SUBMISSION

The code is in much better shape and every automated check passes, but mandatory store requirements still need
people, accounts and devices: adult-owned developer accounts, Google's 14-day closed test, an iOS build, real-device
testing, a deploy, an email sender and a reviewer demo account. Nothing has been submitted, so neither store has
approved anything.

Restore point: git tag `checkpoint-before-six-agents` (commit 9a0dbf4). All changes since then are **uncommitted and
not deployed**: 33 files changed (+241/−145), plus new `src/app/consumer-health-data/`, `src/app/licenses/` and
`scripts/test-age-rules.mjs`.

## How the work was done

| Role | Who did it | Output |
|---|---|---|
| 1 Research | Subagent | 29 requirements (R1–R15 code, R16–R29 human), sources cited |
| 2 Implementation | Subagent | R1–R5, R8–R15 done; R6/R7 deferred (native code, can't build here) |
| 3 Evaluation | Subagent | APPROVED WITH CONDITIONS; found the teen calorie-target bug |
| 4 Audit, 5 Testing, 6 Fixes | **Orchestrator, not separate subagents** | The 5-hour usage limit refused new subagents; the owner chose to continue in the main session |

## Age rules (owner's rule: 13+ only)

| Rule | Result | How checked |
|---|---|---|
| Under 13 can't sign up (10-year-old, turns 13 tomorrow) | PASS (403) | API test |
| Same device retries as an adult after an under-13 attempt | PASS (blocked, 403) | API test |
| Turns 13 today can sign up | PASS | API test |
| Future date, Feb 30, Apr 31, Feb 29 in a non-leap year rejected (signup and Settings) | PASS (400) | API + browser test |
| Teen changes birth date to 25, to exactly 18, or to 30 via the onboarding save | PASS (403 `age_locked`) | API test |
| Teen changes to another under-18 date | PASS (200) | API test |
| Teen gets no daily calorie or macro target: Home, plan summary, strategy, Stats, meals, reports, progress, challenges, workouts, `/api/me`, `/api/profile` | PASS (`goal: null`, no target fields) | API test + Home and Stats checked in the browser at 375 px |
| Teen "lose weight" goal is not stored (so it can't switch on at 18) | PASS (stored as `none`); 0 minors with a stored goal in the local database | API test + database query |
| Teen fasting blocked | PASS (403) | API test |
| Teen can log food and sees that food's calories | PASS | API test |
| All 7 AI features send the "minor: no targets, no weight loss, no fasting" instruction | Code check only | No AI key locally, so real AI answers are **untested** |
| Teen deletes the account and signs up again as an adult | **Possible** (200) | Only store age signals (R6/R7) can stop this |

## Fixes made in this round (all verified)

| # | Severity | Fix | Proof |
|---|---|---|---|
| F1 | HIGH | Teens no longer get a daily calorie/macro target (`recommendedIntake` returns null for minors, `src/lib/nutrition/targets.ts`) | API tests; teen Home shows "Calories eaten" with no target |
| F2 | HIGH | Teen lose/gain weight goals are never stored (`src/lib/profile.ts`) | API test + database query |
| F3 | MEDIUM | Impossible dates (Feb 30) rejected at signup and in Settings (`isRealDate`, `src/lib/shared/dates.ts`) | 400 on 4 bad dates; real leap day accepted |
| F4 | MEDIUM | Stats no longer breaks when `range` isn't a number (`src/app/api/stats/route.ts`) | 200 instead of an error |
| F5 | MEDIUM | Onboarding Continue stays in the same place on every step, so a tap can't land on Skip | Continue measured 67 px from the bottom on both kinds of step |
| F6 | LOW | Removed the dead-end Language and Theme settings and the duplicate "Rate FuelWell" | Settings checked in the browser |
| F7 | LOW | "a optimal pace" → "an optimal pace"; Privacy, Terms and Settings text now say teens get no calorie targets | Code check |

Agent 2's earlier fixes (age lock, report buttons on all AI output, neutral age screen, per-IP sign-in limit,
privacy fixes, licences page, Washington health-data page, report-only CSP, Android 16 large-screen opt-out, arm64,
optional last name, onboarding double-submit) passed its 31 checks and are covered again by the tests above.

## Test results

- `scripts/test-age-rules.mjs` against the local dev server: **83 passed, 0 failed** (age rules, adult features,
  cross-account access, signed-out access on 21 API routes, 11 public pages returning 200).
- Cross-account: adult can't edit or delete a teen's food entry (404); the teen's entry is unchanged.
- Adults keep everything: calorie target 2,350 kcal on Home, Stats, strategy and plan summary; weight goal; fasting; birth-date edits.
- Type-check: exit 0. There is no lint setup and no other test suite in the project.
- Visual (browser at 375×812): teen Home, Settings and Stats have no sideways scrolling and nothing missing.

## Untested

- AI answers (no API key locally): scan, assistant, meal ideas, strategy, weekly review, event tips.
- The Android and iOS apps: no Android SDK or Xcode here, and no real phone or tablet.
- Production: none of this is deployed; live `/delete-account` still redirects to login.
- Speed: only seen in dev mode, which is slow on first load; not measured in production.
- Password reset email: there is no email sender in production.

## Remaining bugs and weaknesses

| Severity | Issue |
|---|---|
| MEDIUM | A teen can delete their account and sign up again as an adult. Fix: store age signals (R6/R7), which need a Mac and device builds. |
| MEDIUM | Home has about 10 cards and More about 20 sections. That's busier than the simple UI the owner wants, and trimming it is the owner's product call. |
| LOW | The quick-add + button covers the last row on long pages (Settings). |
| LOW | Per-IP limits trust `x-forwarded-for`. Vercel sets this header itself; anywhere else it could be faked. |
| LOW | CSP is report-only; switch to enforcing after checking the live site's console. |

## Security and performance

- **Security:**
  - Sessions use httpOnly, Secure (in production), SameSite=Lax cookies.
  - All 21 tested private API routes return 401 when signed out.
  - Records are scoped to their owner (cross-account test passed).
  - Sign-in, signup, forgot-password, support and report have rate limits stored in the database.
  - Under-18 rules are enforced on the server, not only in the screens.
  - Bundle check from earlier: no secrets in the app files.
- **Performance:** not measured in production. Nothing slow was seen beyond dev-mode compiling.

## Apple App Store

- **Done:**
  - Account deletion in the app.
  - Privacy policy and data inventory.
  - Permission to send data to AI (5.1.2(i)).
  - Report button on every AI answer.
  - Privacy manifest.
  - Under-18 protections.
  - Reviewer notes drafted.
- **Remaining (mandatory):**
  - Apple Developer account owned by a parent ($99/yr).
  - Mac or macOS CI with Xcode 26.2+, then the build, signing and TestFlight.
  - iPhone testing.
  - Age-rating questionnaire and App Privacy answers.
  - Screenshots.
  - Reviewer demo account.
  - Working password-reset email.
  - Deploy of the website changes.
  - Declared Age Range (Texas).
- **Risk:** guideline 4.2 (web-based apps) — needs real-device proof that it feels like an app.

## Google Play

- **Done:**
  - Targets Android 16.
  - Signed AAB build in CI (not run yet).
  - Account deletion in the app.
  - Web deletion page (built, not deployed).
  - Report button on every AI answer.
  - Health and teen protections.
  - Draft listing and Data safety inventory.
- **Remaining (mandatory):**
  - Play Console account owned by a parent ($25, age 18+).
  - 12 testers opted in for 14 days in a row.
  - Upload key saved as GitHub secrets and backed up.
  - Deploy so `/delete-account` works live.
  - Data safety form, Health apps declaration, content rating, target audience (13+).
  - Screenshots.
  - Reviewer login.
  - Play Age Signals.
  - Device testing.

## Human requirements

1. A parent opens the Google Play ($25) and Apple ($99/yr) developer accounts.
2. Line up 12+ testers for 14 days.
3. Approve a deploy of these changes.
4. Pick an email sender (needs a domain, about $7 for the first year).
5. Approve a reviewer demo account.
6. Get a Mac or macOS CI for iOS.
7. Test on real phones.
8. Get a legal review of the Washington health-data page and the Texas age rules.
9. Decide whether to simplify Home.

## Scores (out of 10)

| Category | Score | Why |
|---|---|---|
| Functionality | 7.5 | Core flows pass; AI untested locally |
| User experience | 6.5 | Dead ends removed, onboarding fixed; Home still busy |
| Design | 7 | Clean and consistent |
| Mobile compatibility | 6 | Fine at 375 px in a browser; no real device |
| Security | 7.5 | Server-side checks, limits, owner-scoped records |
| Performance | 6 | Not measured in production |
| Accessibility | 6 | Labels on main controls; no screen-reader test |
| Apple readiness | 3 | Account, build, device and demo account missing |
| Google Play readiness | 3.5 | Account, 14-day test and deploy missing |
| Overall product quality | 7 | Solid and safe for teens; needs device proof |
