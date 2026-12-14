# Changelog

## Phase 07H - 2026-12-14

- Added repository-root Vercel configuration for the Expo PWA export, direct app URLs and release-aware cache headers. Documented the project settings and owner rollout checks.

## Phase 07G - 2026-12-14

- Fixed cross-tab recovery so reopening local records returns to the route that was open before replacement.
- Fixed focus restoration after closing Home Quick Add and cancelling Settings discard in WebKit. Added the release verification record and physical-device checklist.

## Phase 07F - 2026-12-14

- Added a standalone install manifest, RBC icons and maskable artwork, browser installation controls and Safari instructions.
- Added integrity-checked offline assets, offline and update indicators, and safe activation when existing RBC windows close.

## Phase 07E - 2026-12-13

- Added portable browser JSON export and replacement restore with preview, integrity validation and legacy savings acknowledgment.
- Added exact-phrase local deletion, atomic rollback and onboarding recovery. Previously downloaded files remain available.

## Phase 07D.6B - 2026-12-13

- Corrected destructive action and dropdown indicator contrast.
- Restored native modal Tab order and aligned tutorial callouts and touch targets in short landscape viewports.

## Phase 07D.6A - 2026-12-13

- Added centralized responsive breakpoints, adaptive card and form columns, and desktop sidebar navigation.
- Adapted onboarding, charts and overlays for resizing and short landscape viewports. Renamed the original 07D.6 to 07D.6B — UI Regression Review.

## Phase 07D.5 - 2026-12-13

- Added touch swipes between the five primary tabs with directional transitions, reduced-motion support, and gesture guards for scrolling, controls and browser edges.
- Refined navigation, press and overlay animations, sheet dismissal, and haptics on supported touch devices.
- Restored page scrolling where the Expo web reset had locked the document body.

## Phase 07D.4 - 2026-12-13

- Added browser Insights for recorded period totals, trends, category and spending classifications, budget and savings progress, and contextual tips.
- Added category management, local profile and settings editing, and More navigation for Help, tutorial replay, Privacy and About.

## Phase 07D.3 - 2026-12-13

- Added daily, weekly and monthly budgets with spending warnings and read-only historical configurations.
- Added savings goals, contributions, withdrawals, lifecycle actions and review links for historical discrepancies. Home shortcuts and ledger updates use production IndexedDB.

## Phase 07D.2 - 2026-12-13

- Replaced the web Home and Activity placeholders with live summaries, balance visibility, and searchable, filterable transaction history.
- Added income and expense sheets, transaction editing and confirmed deletion. IndexedDB refreshes both screens after commits and rejects stale transaction changes.

## Phase 07D.1.1 - 2026-12-13

- Validation: 52 distinct browser cases passed across recorded runs, including a final 12/12 focused check and 6/6 default-production boundary check; web typecheck, targeted lint/formatting and export passed. Captured 55 final screenshots at 360/390/430/768/1440px. Android screenshot parity remains unverified.

- Refined the web UI against the actual Android source: native theme values, typography, spacing, splash timing/decorations, all three layered animated illustrations, profile cards, segmented preferences and starting-balance keypad. Preserved the original crest and accessible browser input semantics.
- Matched the compact crest header, 60px stationary tab bar and active marker, tutorial scrim/highlight/card/progress styling, and prepared browser shared components with motion preferences and focus handling. Added isolated visual/keyboard checks and before/after web comparisons at the requested widths.
- Preserved production IndexedDB, shared financial rules, native UI and backup/schema contracts. See `docs/milestones/PHASE-07D.1.1-REPORT.md` for actual validation and remaining Android/physical Safari verification. Stop for owner visual review; no 07D.2, Cloud Build or deployment.

## Phase 07D.1 - 2026-12-13

- Owner accepted 07C.1 at the technical implementation level. Added the Android-referenced browser startup, approximately 2.5-second branded splash, three-page introduction, role/profile/preferences/optional opening-funds setup and guarded Home → Activity → Budget → Savings → More shell. Unfinished financial screens are labelled under development.
- Connected the production IndexedDB repository with atomic first-profile creation, existing-profile rejection, transactional preference patches, durable reset/restoration handling and recoverable blocked/incompatible/storage-error states. Added persistent tutorial foundation with implemented shell targets, keyboard focus handling, responsive safe-area layouts and appearance/motion settings. Technical proof routes require an explicit test/development build flag and are disabled by default.
- Validation passed: 90 distinct targeted browser checks across Chromium/Firefox/WebKit through integrated checks and focused reruns, plus 6 default-production boundary checks; web TypeScript, targeted lint/formatting and production exports. Corrected Router draft retention and browser-specific tutorial focus handling; preserved the frozen financial oracle.
- No native/shared financial rule, schema, lockfile or signing changes; no dependency install, 07D.2 financial UI, EAS build or deployment. See `docs/milestones/PHASE-07D.1-REPORT.md` for actual validation, screenshots, preview commands and remaining physical Apple/APK checks. Stop for owner visual and functional review.

## Phase 07C.1 - 2026-12-12

- Owner accepted 07C at the technical implementation level. Corrected historical savings validation in the shared core: unordered same-day net balances, pointwise rejection of new/worse deficits after affected creates/edits/deletes, and hide/delete safeguards. Native SQLite and browser IndexedDB enforce the same rule atomically.
- Preserved legacy records and unchanged format-1/schema-3 backup acceptance; added read-only diagnostics across active/archived/hidden/deleted goals and allowed non-worsening repairs without blocking unrelated operations. Documented the proposed future warning/review UI. Frozen 07C oracle remains unchanged; its formerly accepted withdrawal before funding now has an explicit rejection expectation and legacy-import continuation.
- Validation passed: 71 Node tests; 42 targeted Chromium/Firefox/WebKit repository checks; native/shared/web TypeScript; targeted lint; production web export. No dependency/schema change, native UI work, EAS build or deployment. Physical Apple/Home Screen/APK checks remain pending. See `docs/milestones/PHASE-07C.1-REPORT.md`; stopped for owner review before 07D.

## Phase 07C - 2026-12-12

- Extracted the dependency-free shared financial core, DTOs, defaults and unchanged portable backup codec; retained native synchronous interfaces through SQLite/Drizzle compatibility adapters and preserved native schema, recovery, UI and signing/identity configuration.
- Added the asynchronous production IndexedDB repository with atomic profile/preferences/ledger writes, captured inputs/generations, revisions, reset/replacement tombstones, cross-tab invalidation, upgrade/error handling and a synthetic technical harness. No Phase 07B demonstration records are migrated.
- Final validation passed: 68 Node tests, 75 Chromium/Firefox/WebKit checks, native/web/shared TypeScript, targeted lint, production web export and local Android Hermes export. Historical savings-prefix validation remains an explicitly preserved native gap; physical Apple/Home Screen/APK verification remains pending. See `docs/milestones/PHASE-07C-REPORT.md`; stopped before Phase 07D, Cloud Build or production deployment.

## Phase 07B - 2026-12-12

- Accepted Phase 07A architecture B per owner authorization; added independent `apps/web` Expo Web/Router/HeroUI Native/Uniwind shell and synthetic IndexedDB proof with atomic transactions, durable reset generations, cross-tab invalidation and upgrade/error handling. Android source, financial logic/schema and dependency files remain unchanged; root TypeScript/EAS exclusions isolate the web package.
- Clean web install/export/typecheck and Expo Doctor 20/20 passed; 39/39 core Chromium/Firefox/WebKit checks, 3/3 targeted persistence-permission checks and existing native financial/data-management checks passed. Physical iPhone/iPad/Home Screen/APK behavior remains unverified. See `docs/milestones/PHASE-07B-REPORT.md`; stopped for owner review before 07C, with no offline-install setup, EAS build or production deployment.

## Phase 07A - 2026-12-12

- Completed assessment-only PWA compatibility review; documented installed-version evidence, options A/B, separate web frontend/shared-core + IndexedDB recommendation, risks and implementation gates in `docs/milestones/PHASE-07A-REPORT.md`. No implementation or dependency changes; owner approval required before Phase 07B.

## Phase 05C.4 - 2026-12-11

- Removed delayed tab-icon selection: icon/label highlights now crossfade from the same native pager position as the indicator; taps use the pager jumpTo path. Removed the separate 160 ms icon-scale tween; semantic selection remains tied to the authoritative route.

- Added native finger-following paging across the five existing tabs through Expo Router's integrated js-top-tabs navigator, with a fixed bottom bar and animated purple position indicator. Route names, screen state, Quick Add and first-tab Android Back handling are preserved.
- Shared sheets/dialogs/selectors, keyboard, tutorial, data operations, secondary-route focus and horizontal chart touches block tab swipes. Reduced-motion/tutorial programmatic transitions are immediate.
- Added Expo-compatible react-native-pager-view 9.0.7 and react-native-tab-view ^4.3.0, the required peer for the bundled navigator. Device gestures and standalone APK behavior await owner review; no EAS build started.

## Phase 05C.3 - 2026-12-11

- Guarded profile-reset navigation with router.canDismiss before dismissAll, avoiding an unhandled POP_TO_TOP action when a restored/deleted profile remounts an empty navigation history. Startup replacement remains in place.

- Fixed restore read-permission failures in Expo Go by using the FileSystem-native picker and reading its granted file directly instead of a DocumentPicker copy outside the scoped cache. External originals remain untouched; size and full backup validation remain required.

- Fixed deletion/startup recovery failing with locked-table/VACUUM errors: checkpoint queries now use Expo SQLite helpers that finalize their statements before native VACUUM. Added a real SQLite active-cursor regression and busy-checkpoint coverage; recovery markers remain intact on genuine cleanup failure.

- Added explicit Save to device with a native destination picker and verified JSON writes, alongside Share a copy. Existing filenames get numbered copies; cancelled/failed saves do not claim success. Refined More data/account rows with explanatory text, icons and separators.

- Fixed startup recovery colliding with an active data operation: recovery waits for operations/preference writes and shares one pending promise; restore/delete reload the profile only after releasing their lock. Added three coordination regressions.

- Fixed backup verification racing the SDK 58 asynchronous file write; readback and sharing now wait for write completion, with delayed-write and write-failure regression tests.
- Owner follow-up: moved backup, restore, privacy and account deletion directly onto More; removed duplicate Privacy and the stale planned backup/restore entry.

- Added Settings backup/restore/privacy and typed-confirmation local account deletion, plus onboarding restore. JSON backups preserve IDs, centavos, history and preferences; preview precedes replace-only restoration.
- Added coordinated writes, transactional replacement and durable startup recovery across SQLite/AsyncStorage, app-private file cleanup and fresh Light onboarding after deletion. External copies remain.
- Added SDK-compatible Expo file-system/document-picker/sharing packages and Android backup/data-transfer exclusions. Native file flows and rebuilt-app behavior require owner verification; see `docs/milestones/PHASE-05C.3-REPORT.md`.

## App v0.5.8 target (Phase 05C.2) - 2026-12-10

- Branded splash now holds for 2.5 seconds measured from when the custom surface becomes visible: gentle crest fade/scale, staggered "RBC" / "Royal Budgeting Companion" / "Make every peso count." reveals, a decorative looping progress sweep (no fake initialization progress), and a 2200–2500 ms fade into onboarding/Home. Native handoff, error gating, background-return behavior and the dev-only replay preview are preserved; reduced motion gets a static 2.5 s hold.
- Onboarding intro pages adopt the spec copy ("Know your money", "Spend smarter", "Reach your goals") with direction-aware horizontal page transitions, illustration fade-in, staggered title/description reveals, spring-animated pagination dots, subtle stage entrances and a 360 ms cooldown so rapid Continue/Back/Skip taps or double back presses cannot skip steps. Swipe and hardware-back behavior, role/name/opening-balance/budget-period preferences, completion persistence, first-run tutorial and opening-balance idempotency are unchanged; blank starting balance still completes at ₱0.00 with no record.
- Replaced the last custom pig artwork: the onboarding goals illustration now layers a lucide PiggyBank with a peso-coin drop and Target badge, and the dev-lab AnimatedPiggyBank was rebuilt on lucide with the same export API. Crest, launcher icon and user-selected savings goal icons (saved identifiers) untouched; react-native-svg retained for charts/backdrops.
- Fresh installations now default to light appearance (`createDefaultUserPreferences`), applied before the first visible frame; stored appearance is preserved for existing users with no preference version bump, and Settings Light/Dark/System is unchanged. app.json `userInterfaceStyle` stays "automatic".
- `npm run typecheck`: PASS; `npx expo export --platform android`: PASS; `npm run test:phase04g` 25/25, `npm run test:financial` 20/20, tutorial flow 7/7: PASS; eslint/prettier on changed files: PASS. Expo Doctor not run (no dependency/native config change). Device checks (splash timing, transitions, fresh-install light mode): NOT TESTED (`adb` unavailable); no EAS build initiated. See `PHASE-05C.2-REPORT.md`.

## App v0.5.7 target (Phase 05C.1) - 2026-12-10

- Root cause of the blank release modals: development ran in Expo Go, where the TrueSheet native module is absent, so every form was tested on the React Native Modal backend; the standalone APK linked TrueSheet and its native sheet path presented sheets with blank content.
- Android now uses the shared React Native Modal backend in all builds (dev, production JS, release APK) while iOS keeps the native HeroUI/TrueSheet path. The public RbcBottomSheet interface and present/dismiss behavior are unchanged, so income, expense, savings, budget/category/goal editors and the savings goal action menu were fixed in one shared component.
- Hardened the Modal backend with explicit native styles for panel geometry, a bounded scrollable body, compact header, sticky safe-area footer, themed colors, dimmed backdrop, reduced-motion animation, keyboard-safe Android layout and a gesture root inside the Modal; the iOS native wrapper gained explicit bounds and themed text colors.
- Checked other modal consumers: category/goal dropdowns (React Native Modal), confirmation dialogs (HeroUI Dialog portal) and transaction details (inline) are on unaffected backends.
- `npm run typecheck`: PASS; `npx expo export --platform android`: PASS; production-mode `--no-dev --minify` bundle served: PASS; eslint/prettier on the changed file: PASS. Financial tests and Expo Doctor not run (no business logic or dependency change). Release-APK modal rendering and the zero-balance fresh-profile flow: NOT TESTED (`adb` unavailable); owner checklist and exact EAS command in `PHASE-05C.1-REPORT.md`.

## App v0.5.6 target (Phase 05B.6) - 2026-12-10

- Reattached the walkthrough's balance, quick-action, activity, budget, savings and Financial Insights targets to the current native views; removed unused target identifiers.
- Fixed the alignment root cause: target frames from `measureInWindow` were used as overlay-local coordinates, and measurement could run before destination focus/layout or complete after the step changed. Frames are now normalized to the measured overlay, measured only after target focus/layout, rechecked across layout/scroll/keyboard changes and canceled when stale.
- Added scroll-to-target behavior, safe-area/tab/keyboard-aware tooltip placement, a rounded 7 dp-clearance spotlight, aligned pointer and short Reanimated transitions. Rapid actions are gated, missing targets use a centered fallback, and reduced motion skips animations.
- Preserved first-run offer, dismissal/completion persistence and replay from More; successful Finish returns to Home. No financial records or preference migration were changed.
- `npm run typecheck`: PASS; focused tutorial/preference tests: PASS (15/15). Android alignment: NOT TESTED (`adb` unavailable); no dependency/native configuration change.

## App v0.5.5 target (Phase 05B.5) - 2026-12-10

- Replaced the savings-card action row with an accessible kebab menu and compact action sheet; retained confirmation and zero-balance deletion safeguards, and formatted target dates for display.
- Made the shared icon picker a compact selected-icon dropdown that expands to a bounded searchable grid. Product savings empty states and summaries now use the standard piggy-bank icon; the original artwork remains available in the animation gallery.
- Bounded TrueSheet auto sizing to the available safe-area viewport and made the body a scrollable region between sticky header/footer; the fallback modal now uses measured safe-area height and bottom inset padding. Savings Quick Add hides unusable fields when the selected operation has no eligible goals and refreshes goal options on financial updates without clearing draft fields.
- Unified Home, Activity, Budget, Savings and More around the reusable crest header. Typecheck: PASS; financial/database safeguards: PASS (20/20); icon fallback tests: PASS (2/2). Android visual verification: NOT TESTED (`adb` unavailable); no dependency/native configuration change.

## App v0.5.4 target (Phase 05B.4) - 2026-12-10

- Replaced Home text shortcuts with equal-width semantic icon actions and removed duplicate savings-goal illustrations in favor of one selected library icon with legacy fallbacks and a shared searchable icon picker.
- Added Active/Achieved/Hidden goal views, hide/restore actions and confirmed soft deletion guarded by zero allocated funds; history remains linked and hidden balances are unchanged.
- Bounded shared selectors to five 52 dp rows and replaced the Expo Router default black Android tab ripple with theme-aware purple feedback. Root causes: goal cards rendered both a generated piggy-bank and selected icon (plus a completion illustration); the default tab pressable supplied a black light-mode ripple.
- Added a non-destructive SQLite migration and focused persistence, migration, icon fallback and dropdown sizing coverage. `npm run typecheck`: PASS; financial/database tests: PASS (20/20); icon/dropdown tests: PASS (5/5). Android visual verification: NOT TESTED (`adb` unavailable); no dependency or native configuration change.
- Fixed a duplicate `m0002` import/entry in the Expo SQLite migration bundle exposed by Android bundling.

## App v0.5.3 target (Phase 05B.3) - 2026-12-10

- Replaced the shared Income, Expense and Savings transaction drawer keypad with an editable peso-prefixed native decimal input; existing integer-centavo parsing, amount validation and persistence paths remain in place.
- Compacted the form by making the optional note expandable, keeping category/goal and native date selection in place, and preserving the auto-sized TrueSheet and sticky save action.
- `npm run typecheck`: PASS. Native visual verification: NOT TESTED; no dependency or native configuration change.

## App v0.5.2 target (Phase 05B.2) - 2026-12-10

- Coordinated splash visibility with the first layout of the opaque custom surface; the native splash remains until that surface is ready, then the branded reveal completes before the route is exposed.
- Extended the custom crest/RBC/title/tagline reveal to approximately 1.2 seconds; reduced-motion mode remains static and startup failures still reach the recovery screen.
- Added a development-only Replay Splash control to the Component Lab. No native configuration or dependencies changed, so no rebuild or Expo Doctor run was required.
- `npm run typecheck`: PASS. Android visual testing: NOT TESTED (`adb` unavailable); Expo Go does not reproduce the configured native splash.

## App v0.5.1 target (Phase 05B.1) - 2026-12-10

- Enhanced the existing Expo native splash experience with a brief school-crest, title and tagline reveal that respects theme and reduced-motion preferences.
- Added an eight-step interactive walkthrough with measured highlights, safe-area-aware tooltips, screen navigation, progress, Back/Next/Skip/Finish, automatic first-run offering and replay from More / Help & Support.
- Added local tutorial completion/dismissal preferences with a version 1/2 migration; the guided tour never creates or edits financial records.
- `npm run typecheck`: PASS. Focused tutorial/preferences tests: PASS (11/11). Android smoke testing remains NOT TESTED (`adb` unavailable); owner visual verification is required.

## App v0.5.0 target (Phase 05A) - 2026-12-10

- Added editable needs/wants/other classification for expense categories with sensible default suggestions and a non-destructive SQLite migration for existing categories.
- Added SQLite-derived needs/wants/other expense insights and responsible-spending/savings review tips to Financial Insights.
- Strengthened privacy and onboarding messaging for voluntary participation, local-only records and the educational non-banking purpose.
- Verified the isolated original proposal sample: ₱5,000 income - ₱3,500 expenses - ₱500 savings = ₱1,000 remaining.
- Follow-up: changed the expense-classification migration to add its constrained column in place instead of rebuilding `categories`; populated-database regression confirms transaction and budget references are preserved (database tests 9/9).
- `npm run typecheck`: PASS. Financial/database tests: PASS (16/16). Phase 04G analytics/preferences tests: PASS (18/18). Native smoke testing remains NOT TESTED.

## App v0.4.2 target (Phase 04G.2) - 2026-12-10

- Stabilized shared native drawer/TrueSheet content with explicit 20 dp horizontal padding in headers, scroll bodies and footers, 12 dp field gaps and bounded safe-area surfaces.
- Standardized the native selector drawer with 52 dp rows, explicit padding, search, selected checkmarks and safe-area-aware scrolling.
- Redesigned Home with a white compact crest/greeting header, separate inset purple wallet card and equal-width icon quick actions.
- Replaced truncated Activity date tabs with a native date dropdown while preserving custom native date ranges and combined filters.
- Reworked financial comparison bars and spending trend layout with bounded static dimensions and finite-value guards.
- `npm run typecheck`: PASS. Native Android visual verification remains NOT TESTED; no dependency or Expo configuration change was required.

## App v0.4.1 target (Phase 04G.1) - 2026-12-10

- Refined Home into a compact wallet-style header with the crest, left-aligned balance, savings and period cash-flow summaries, and four icon-style quick actions.
- Added centralized reactive financial invalidation coverage across SQLite mutations and stale-response guards in focused financial screens.
- Added reusable native `RbcSelectField` and `RbcDateField` controls, activity date/category/search filtering, compact budget/savings/Quick Add forms, and shared padded safe-area-aware bottom-sheet behavior.
- Added `@react-native-community/datetimepicker` using the Expo SDK 58-compatible plugin.
- `npm run test:financial`: PASS (15/15); `npm run test:phase04g`: PASS (17/17); `npm run typecheck`: PASS; `npm run doctor`: PASS (20/20). Native Android smoke testing remains NOT TESTED; owner verification is required.

## App v0.3.0 target (Phase 04G) — 2026-12-10

- Replaced More with a personalized tools hub and added SQLite-derived period analytics, SVG spending trends, category/source breakdowns, comparisons, savings/budget insights, and evidence-based observations.
- Added stable-ID category create/rename/archive/restore flows and persistent profile, budget-period, appearance, balance-visibility, haptics and motion settings. Migrated existing local preferences to version 2 without changing the SQLite schema.
- Added local-data privacy information and About with the original crest. Future education, calendar, recurring, reports and backup remain labeled as planned.
- `npm run test:phase04g`: PASS (17/17); `npm run typecheck`: PASS. No dependency/native configuration changes; Expo Doctor not run. Native smoke testing remains NOT TESTED; see `docs/milestones/PHASE-04G-REPORT.md`.

## App v0.2.0 target (Phase 04F) — 2026-12-10

- Replaced Budget and Savings placeholders with persistent effective-dated spending limits, category budgets, multiple goal management, progress/history, transfers and archive-safe savings.
- Integrated period/category budget progress into Home and connected savings contributions/withdrawals to Quick Add, Activity filters and goal history.
- Focused financial/database tests passed (14/14) and typecheck passed. Native smoke testing was unavailable; production dependency audit findings are documented in `docs/milestones/PHASE-04F-REPORT.md`.

## App v0.1.0 (Phase 04E) — 2026-12-10

- Added versioned local SQLite/Drizzle storage, role-seeded categories, idempotent opening-balance import, and integer-centavo ledger calculations.
- Replaced the Quick Add preview and Home/Activity placeholders with persistent income/expense entry, derived dashboard summaries, searchable transaction history, editing and confirmed deletion.
- Focused financial/database tests passed (8/8), TypeScript typecheck passed, and Expo Doctor passed (20/20). Native smoke testing was not available; see `docs/milestones/PHASE-04E-REPORT.md`.

## App v0.1.0 (Phase 04D.1) — 2026-12-10

- Fixed the onboarding content viewport by setting explicit native flex sizing on the introduction and shared profile/preferences scroll layouts.
- Applied resolved theme colors to setup text, surfaces, role selection, progress indicators and Android status-bar icon contrast; added a static illustration fallback while preserving the Phase 04C animated components.
- Typecheck and Android visual review status: see the Phase 04D.1 addendum in `docs/milestones/PHASE-04D-REPORT.md`.

## App v0.1.0 (Phase 04D) — 2026-12-09

- Replaced the font-only startup gate with a crest-branded light/dark native splash, persisted appearance hydration, and first-launch/returning-user route selection.
- Added swipeable, reduced-motion-aware onboarding, role and preferred-name setup, budget-period and appearance preferences, and an optional amount-first starting-balance keypad.
- Added versioned local AsyncStorage preferences with invalid-data defaults and an idempotent pending-starting-balance acknowledgment; no ledger transaction or new dependency was added.
- Preserved the five-tab placeholder experience and restricted the Component Lab route to development builds.
- `npm run typecheck`, focused startup/persistence/currency tests (7/7), and Expo Doctor (20/20) passed; native smoke test remains for owner review. See `docs/milestones/PHASE-04D-REPORT.md`.

## App v0.1.0 (Phase 04C.1) — 2026-12-09

- Reworked shared TrueSheet and Expo Go fallback surfaces with explicit opaque theme backgrounds, dimmed backdrops, safe-area handling, scrollable content, sticky header/footer and keyboard-aware behavior.
- Redesigned Quick Add as an amount-first expense/income/savings preview with category or savings-goal selection, optional note and a persistent preview action; hides the floating quick-add button while presented.
- Added compact Home and secondary headers, simplified normal-screen placeholders, tightened tab navigation and aligned reusable controls to responsive design tokens.
- Preserved Phase 04C animation work; its final validation remains pending.
- `npm run typecheck`: PASS. Native visual verification: owner check required; no Android runtime check claimed (`adb` unavailable).

## App v0.1.0 (Phase 04B) — 2026-12-09

- Extended centralized design tokens (`src/global.css`, `src/theme/tokens.ts`) with category color tokens, typography, spacing, radii, elevation, dimensions, and motion timings.
- Added pure string-based PHP centavo/keypad utilities (`src/utils/currency.ts`) and optional `expo-haptics` (`src/utils/haptics.ts`).
- Implemented 14 general UI components (`src/components/ui/`) and 12 financial UI components (`src/components/financial/`) aligned with the approved HTML prototype and HeroUI Native v1.1.2.
- Refined the 5-tab bar with active icon pills, subtle Reanimated tab/balance/progress motion, and a `QuickAddButton` + `QuickAddPreviewSheet` UI preview (`BottomSheet` / `TrueSheet` in native builds with an automatic `Modal` fallback in Expo Go); extended `/dev-lab` into the interactive RBC Component Lab.
- Passed `npm run typecheck`, `node --test src/utils/__tests__/currency.test.mjs` (3/3), and `npx expo-doctor` (20/20); native Android smoke check remains untested in this environment.

## App v0.1.0 (Phase 04A) — 2026-12-09

- Initialized Expo SDK 58 + HeroUI Native + Uniwind + Tailwind v4 TypeScript shell (`Royal Budgeting Companion`, provisional package ID `com.rbc.royalbudgetingcompanion.provisional`).
- Added school-purple (`#9D009D` / `#DC77DC`) semantic light/dark/system theme, local Plus Jakarta Sans fonts, original school crest component, reduced-motion preference context, five placeholder tabs (`Home`, `Activity`, `Budget`, `Savings`, `More`), and dev-only `/dev-lab` verification screen.
- Passed `npm run typecheck` and `npx expo-doctor` (20/20); native Android smoke test deferred to owner.

## Documentation v0.2 — Antigravity lean mode

- Replaced Codex prompt with Antigravity instructions. Reduced repetitive audits, checks and reports; retained critical financial/data/security verification at relevant milestones.
- Retained original reference assets, product scope and HeroUI/Uniwind guide. No native implementation or tests performed.

## Documentation v0.1 — 2026-12-09

- Consolidated approved Phase 01 product scope and Phase 03B prototype direction.
- React Native replaces proposed Flutter; HeroUI Native + Uniwind replaces proposed NativeWind/Reusables.
- Added implementation contracts, staged dependency plan, official HeroUI/Uniwind integration guidance and Phase 04A prompt.
- Preserved supplied original references.
- Native application initialization, dependency resolution and Android testing are NOT yet completed. Target app version for foundation milestone: 0.1.0.
