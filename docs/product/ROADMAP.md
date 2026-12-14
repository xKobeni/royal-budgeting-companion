# Roadmap and approval gates

## Phase 07H — Vercel Deployment and 404 Fix, 2026-12-14

Repository-root configuration builds only the web app and publishes `apps/web/dist`. Known app routes load the Expo shell directly. The shell and service worker revalidate while content-hashed assets use long-lived caching. See the [Vercel settings and rollout checks](../../apps/web/README.md#vercel-production-project). Owner approval is the gate before redeployment and a live smoke check.

The live URL served the source manifest and icon while `/`, `/index.html`, `/activity` and `/sw.js` returned 404. That response pattern is consistent with publishing the public assets without the Expo export.

Web typecheck, the root-invoked production build, and six Chromium smoke tests passed. Local validation checked the Vercel schema, the direct route and cache rules, and the hashes of all 65 precached files.

## Phase 07G — Cross-platform Verification, 2026-12-14

Release verification covers Chromium, Firefox, WebKit, the production web export and the native/shared regression suite. Browser fixes preserve the intended route after external data replacement and restore focus after dismissing Home Quick Add or cancelling Settings discard. The [verification report and physical-device checklist](../development/PHASE-07G-VERIFICATION.md) record the evidence and outstanding release checks. Owner approval is required before Phase 07H.

## Phase 07F — PWA Installation and Offline Support, 2026-12-14

The browser export adds an installable manifest and integrity-checked offline shell. Releases include lazy routes, fonts and branding assets. Updates wait for existing app windows to close. Cache cleanup removes only previous RBC release caches and leaves financial IndexedDB data intact. Owner review is the gate before Phase 07G.

Web typecheck, production export and four focused Chromium tests passed. The tests covered installability, offline financial writes and reloads, failed and staged updates, and first-load recovery.

## Phase 07E — Backup, Restore and Account Deletion, 2026-12-13

The PWA downloads portable JSON backups from More and restores compatible Android or PWA files from More or onboarding. Restore validates records, previews the replacement and requires acknowledgment of any compatible legacy savings discrepancies. Restore and typed local deletion commit atomically and guard against stale tabs.

Web typecheck, five Chromium data-management checks and 24 native data-management tests passed. Browser tests covered round-trip replacement, invalid files, write rollback, concurrent edits, and interrupted deletion.

## Phase 07D.6A — Responsive and Adaptive Layouts, 2026-12-13

Use centralized width breakpoints and one application tree for phone, tablet and desktop layouts. Wider screens use adaptive card and form columns and a desktop sidebar. Overlays and onboarding accommodate short landscape viewports. Stop for owner review before Phase 07D.6B.

Web typecheck and six focused Chromium checks passed, including 320–1440px width coverage, landscape, overflow, live resizing and touch navigation.

## Phase 07D.6B — UI Regression and Consistency Review, 2026-12-13

Reviewed the PWA after the responsive layout rollout. Corrected dark-theme control contrast, modal keyboard order and tutorial placement in short landscape viewports.

Web typecheck and twelve focused Chromium checks passed, covering responsive routes, splash and onboarding, tutorial alignment, overlays, gestures, chart scrolling, reduced motion and theme contrast.

## Phase 07D.5 — Gestures and Animations, 2026-12-13

The browser uses touch swipes between adjacent primary tabs, directional route transitions, and updated tab, press and overlay motion. Native scrolling, controls, browser history and reduced motion are part of the interaction checks.

Restored document scrolling by overriding Expo's body scroll lock. Web typecheck and five focused Chromium checks passed against the updated local preview.

## Phase 07D.4 — Insights, Categories and Settings, 2026-12-13

Browser Insights uses the shared analytics snapshot. Category management preserves historical transaction references through edits, archive and restore. Settings adds persisted profile and appearance preferences, with Help, tutorial replay, Privacy and About under More. Backup, restore and account deletion remain Phase 07E.

Web typecheck and seven focused Chromium checks passed, including live analytics, category reference preservation, settings persistence and tab navigation.

## Phase 07D.3 — Budgets and Savings, 2026-12-13

Browser Budget and Savings add period navigation and effective-date limits, goal progress and lifecycle actions, savings transfers, and review of historical discrepancies. Home shortcuts open the new workflows, and committed changes refresh Home and Activity from IndexedDB.

Web typecheck and eight focused Chromium checks passed, covering persistence, rejected changes, preserved budget history, and correction of a legacy savings discrepancy.

## Phase 07D.2 — Home, Quick Add and Activity, 2026-12-13

Implemented for owner review. Home shows real balance, budget, savings and recent activity summaries. Quick Add records income and expenses. Activity supports search, filters, details, edits and confirmed deletion, including existing savings transfers. The browser uses its production IndexedDB ledger and shared rules.

Web typecheck and focused Chromium checks passed, including cross-tab updates and historical savings protection.

Phase 07D.2 stopped for owner review before Phase 07D.3 authorization.

## Phase 07D.1.1 — native visual parity, 2026-12-13

The owner authorized visual refinement of 07D.1 before acceptance. Implementation is ready for owner visual review: 52 distinct browser checks, web typecheck, targeted lint/formatting and production export passed; screenshots cover all five requested widths. Web now follows the existing Android source for splash, layered introduction artwork, profile/preferences forms, theme values, compact shell/navigation and tutorial surfaces. Browser-compatible shared controls preserve accessible semantics and the production storage boundary. Native UI, financial rules, schemas and backup formats remain unchanged.

See `docs/milestones/PHASE-07D.1.1-REPORT.md` for actual validation and screenshot comparisons. Android screenshots are unavailable; source-based parity is not pixel-perfect verification. Owner visual acceptance of 07D.1.1 remains pending.

## Prior 07D.1 implementation — 2026-12-13

Phase 07D.1 is implemented for owner visual and functional review. Final unique coverage: 90 targeted browser checks plus 6 default-production boundary checks across Chromium, Firefox and WebKit, completed through integrated checks and focused reruns. Web TypeScript, lint/formatting and production exports passed. This does not accept 07D.1 or advance to 07D.2.

The owner accepted Phase 07C.1 at the technical implementation level and authorized Phase 07D.1 only: production browser startup, Android-referenced application shell, 2.5-second branded splash, three introduction pages, atomic local profile onboarding and tutorial foundation. Home/Activity/Budget/Savings/More use Expo Router, with the minimum real profile-aware landing state and clearly marked unfinished financial screens. Technical proof routes require an explicit development/test build flag. See `docs/milestones/PHASE-07D.1-REPORT.md` for actual validation and owner preview instructions.

At the 07D.1 review gate, full financial screens, 07D.5 tab swipes, 07E browser backup file UI, offline installation, production deployment and EAS Cloud Build were outside scope. Shared 07C.1 historical savings integrity and native Android implementations remain preserved. Physical iPhone/iPad/Home Screen and APK verification remain pending.

Phases 01–03B approved. Phases 04A, 04B, 04D, 04D.1, 04E, 04F, 04G, 04G.1, 04G.2, 05A, 05B.1 through 05B.6, 05C.1, 05C.2, 05C.3 and 05C.4 are implemented; 04D.1 is accepted. Phase 04C animation assets are implemented, with final validation still pending. Native smoke tests for 04E, 04F, 04G, 04G.1, 04G.2, 05A, 05B.1, 05B.2, 05B.3, 05B.4, 05B.5, 05B.6, 05C.1 and 05C.2 remain untested pending owner verification. Phase 05A completes the original proposal's four objectives and five core features. Phase 05B.1 adds the replayable guided tutorial; Phase 05B.2 coordinates native-to-custom splash handoff and a visible branded launch reveal; Phase 05B.3 replaces the transaction keypad with a compact native decimal input; Phase 05B.4 refines Home actions, goal management/icons, shared selectors and tab feedback; Phase 05B.5 standardizes savings actions, icon selection, safe-area sheets and main-tab headers; Phase 05B.6 aligns tutorial targets to current native views and coordinates spotlights with route/layout readiness; Phase 05C.1 fixes the release-only blank modal content by standardizing Android on a hardened React Native Modal sheet backend; Phase 05C.2 delivers the final launch polish — a 2.5 s staged branded splash, animated onboarding intro transitions with a rapid-tap guard, lucide-standardized piggy illustrations and a light-mode default for fresh installs. Phase 05C.3 adds local deletion, portable backup/replace-only restore, startup recovery and Android backup exclusions; native file flows, navigation reset and OS behavior await owner verification. Phase 05C.4 implements native swipeable tabs and stationary bottom-navigation motion, with shared gesture isolation; native verification is pending. Prior native verification remains pending.

| Gate  | Scope                                                                                                                                                  | Exit evidence                                                                                                                              |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 04A   | Initialize project, theme, shell, component verification, documentation                                                                                | Implemented; see `PHASE-04A-REPORT.md`                                                                                                     |
| 04B   | Design tokens, reusable UI, financial components and component lab                                                                                     | Implemented; see `PHASE-04B-REPORT.md`                                                                                                     |
| 04C   | Animated icons, illustrations, haptics, motion assets                                                                                                  | Implemented; final validation pending; see `PHASE-04C-REPORT.md`                                                                           |
| 04C.1 | Refine sheets, compact headers, typography, controls and navigation                                                                                    | Implemented; passed owner visual review                                                                                                    |
| 04D   | Splash, native navigation, onboarding/profile and local preferences                                                                                    | Implemented; see `../milestones/PHASE-04D-REPORT.md`                                                                                       |
| 04D.1 | Onboarding rendering, layout and theme corrections                                                                                                     | Implemented and accepted; see `PHASE-04D-REPORT.md`                                                                                        |
| 04E   | SQLite/Drizzle schema and migrations, financial engine, seeded categories, Quick Add, production Home and Activity                                     | Implemented; financial/database tests 8/8, typecheck passed, Expo Doctor 20/20; native smoke test NOT TESTED, owner verification requested |
| 04F   | Daily/weekly/monthly budgets, preserved configuration history, goal management, savings transfers and Home/Activity integration                        | Implemented; focused financial/database tests 14/14 and typecheck passed; native smoke test NOT TESTED, owner verification requested       |
| 04G   | More hub, SQLite-derived analytics and insights, category management, persistent profile/appearance/privacy preferences, privacy information and About | Implemented; focused tests 17/17 and typecheck passed; native smoke test NOT TESTED, owner verification requested |
| 04G.1 | Reactive financial UI refinement, compact native forms, select/date fields and Activity date/category filters                                                     | Implemented; financial tests 15/15, Phase 04G tests 17/17, typecheck and Expo Doctor 20/20 passed; native smoke test NOT TESTED |
| 04G.2 | Shared drawer/layout standardization, wallet-style Home, compact Activity filters and bounded financial charts | Implemented; typecheck passed; native visual smoke test NOT TESTED |
| 05A   | Original proposal compliance, needs/wants/other classifications and responsible-use traceability                                                                 | Implemented; typecheck and targeted financial/analytics tests passed; native visual smoke test NOT TESTED |
| 05B.1 | Branded native splash reveal and interactive, persistent, replayable app tutorial                                                                                    | Implemented; typecheck and focused tutorial/preference tests passed (11/11); native smoke test NOT TESTED, owner verification required |
| 05B.2 | Coordinate native splash handoff, visible branded reveal and development preview                                                                                     | Implemented; typecheck passed; Expo Go does not reproduce native splash and `adb` is unavailable; owner smoke test required; no native config/dependency change |
| 05B.3 | Replace the shared transaction keypad with native decimal amount input and a compact, keyboard-aware drawer                                                              | Implemented; typecheck passed; owner visual verification remains; no dependency/native configuration change; see `PHASE-05B.3-REPORT.md` |
| 05B.4 | Refine Home actions, savings goal visibility/deletion and icons, shared dropdown sizing, and bottom-tab feedback | Implemented; typecheck, focused financial/database tests (20/20) and icon/dropdown tests (5/5) passed; Android visual smoke test NOT TESTED (`adb` unavailable); no dependency/native configuration change; see `PHASE-05B.4-REPORT.md` |
| 05B.5 | Standardize goal-card actions, compact icon selection, savings illustrations, transaction sheets and main-tab headers | Implemented; typecheck and focused financial/persistence tests (20/20), icon fallback tests (2/2) passed; Android visual test NOT TESTED (`adb` unavailable); no dependency/native configuration change; see `PHASE-05B.5-REPORT.md` |
| 05B.6 | Realign the replayable walkthrough to current native targets; stabilize route transitions, spotlight measurement and safe tooltip placement | Implemented; typecheck and focused walkthrough/preference tests (15/15) passed; Android alignment NOT TESTED (`adb` unavailable); no dependency or native configuration change; see `PHASE-05B.6-REPORT.md` |
| 05C.1 | Fix blank modal content in the standalone Android release APK; standardize Android on the shared Modal sheet backend | Implemented; typecheck, production export and production-mode bundling passed; APK modal rendering and zero-balance flow NOT TESTED (`adb` unavailable); owner build required; no dependency/native configuration change; see `PHASE-05C.1-REPORT.md` |
| 05C.2 | Final launch experience and visual polish: 2.5 s staged branded splash, onboarding transitions and rapid-tap guard, lucide piggy illustrations, light-mode default for fresh installs | Implemented; typecheck, production export and preference/financial/tutorial tests (25/25, 20/20, 7/7) passed; device verification NOT TESTED (`adb` unavailable); no dependency/native configuration change; see `PHASE-05C.2-REPORT.md` |
| 05C.3 | Local account deletion, portable backup, replace-only restore and interrupted-operation recovery | Implemented for owner review; see `PHASE-05C.3-REPORT.md`; native verification pending |
| 05C.4 | Swipeable primary tabs, fixed animated tab indicator and gesture isolation | Implemented for owner review; see `PHASE-05C.4-REPORT.md`; native gesture/APK verification pending |
| 05B   | Extended budget and savings capabilities                                                                                                               | Further enhancements after Phase 04F; no analytics/recurring/reporting in 04F                                                              |
| 05C   | Financial education and advanced analytics                                                                                                                                 | Offline education progress and analytics beyond the local summaries delivered in 04G                                                       |
| 05D   | Calendar, recurrence, reminders, exports                                                                                                               | Idempotent recurrence, permission handling, valid exports                                                                                  |
| 06    | Privacy/reliability and optimization                                                                                                                   | App lock, encryption review, recovery, accessibility, native device tests                                                                  |
| 07    | School release (v1.0 target)                                                                                                                           | Signed Android release, user guide, school-approved voluntary pilot                                                                        |

Version progression: v0.1 local financial foundation with working Home/Activity, v0.2 extended money management, v0.3 budgets/savings, v0.4 core analytics/settings, later literacy and advanced reporting, v0.5 convenience, v0.6 privacy/backup/reliability, v1.0 release. Use focused milestone checks per the lean testing strategy; defer broad suites to integration/release. Owner reviews each gate before advancing. Do not call a target version a released build.
