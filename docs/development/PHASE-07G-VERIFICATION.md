# Phase 07G — Release verification

## Automated checks

- Native and web TypeScript checks and the production web export passed. The default export and the fixture-enabled browser test build used separate outputs.
- All 71 native and shared Node tests passed. Coverage included SQLite migration and ledger behavior, exact centavos, dated savings balances, backup validation, rollback, and deletion recovery.
- All 223 distinct browser checks passed after targeted reruns, with 77 in Chromium, 73 in Firefox and 73 in WebKit. The count uses the latest result for each engine and test. Initial runs exposed cross-tab routing and focus regressions, test artifact collisions, short test waits and a difference in Firefox offline emulation.
- Chromium, Firefox, and WebKit passed the production responsive layouts from 360 px phones to 1440 px desktops, including short landscape layouts, charts, theme changes, overlays and keyboard focus. Chromium also passed touch swipes and the installability probe.
- All three engines passed offline writes and reload persistence with the preview connection cut, plus failed and staged updates that preserve records. Browser tests used a frozen Android backup fixture, verified the exported records, and exercised rollback and interrupted deletion.
- Local headless cold setup reached the form in 3.7–5.4 seconds across Chromium, Firefox, and WebKit, including the intentional 2.5-second splash. The export contains about 5.3 MB of uncompressed JavaScript. The onboarding-to-Insights smoke check observed zero uncaught page errors or unexpected HTTP failures. WebKit reported that it ignored the `interactive-widget` viewport setting.
- Repository-wide lint failed on generated bundles and existing source violations. An Android runtime was unavailable. Release-device behavior and load times over the intended host remain pending.

The browser fixes preserve the active URL through cross-tab reset or restore recovery and return focus to the Home quick-action or Settings back button after cancelling an overlay. Browser test reruns used isolated artifacts and longer waits for the deliberate splash and release-cache installation.

Release readiness remains pending physical-device verification and owner approval. Chromium's automated installability probe does not exercise the operating-system install dialog. Playwright WebKit does not exercise iOS Add to Home Screen.

## Physical-device checklist

Use disposable profiles and synthetic transactions. Keep the original backup file outside the app before testing replacement or deletion.

- **Android release APK.** Cold-launch and finish onboarding. Check system Back, tab swipes, scrolling past charts, sheet dismissal, keyboard and numeric keypad, edge insets, and rotation. Repeat a representative flow with TalkBack and large text enabled.
- **Android data.** Add an income, expense, and savings contribution. Compare the exact balance and category totals before and after force-stopping and reopening the app. Export a backup through the Android file picker.
- **Backup in both directions.** Import the Android file into the PWA, then export from the PWA and restore it into the APK. Compare the balance, budgets, savings, categories, profile, and preferences. Cancel a restore and confirm that existing records remain. With a disposable profile, interrupt deletion, relaunch, and confirm recovery reaches onboarding and the saved backup remains readable.
- **Android Chrome and iOS Safari.** Use a secure test origin. Install from Chrome or use Safari Share → Add to Home Screen. Launch from the icon, verify standalone layout and safe areas, and wait for offline readiness before disconnecting. Open a previously unvisited tab offline, create a record, and relaunch offline to confirm persistence. On iOS, check VoiceOver and the keyboard in short landscape layouts.
- **Desktop.** Check Chrome or Edge installation, Firefox and Safari in browser tabs, keyboard navigation, visible focus, dark theme, and reduced motion. With two installed windows open, stage an update at a test origin, check that a draft survives, then close both windows and confirm the updated app reopens with the same records.
- **Release environment.** Check HTTPS and direct route refreshes on the intended origin. Time cold launch and install caching on a midrange phone over an ordinary mobile connection.
