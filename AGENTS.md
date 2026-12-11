# RBC — Antigravity implementation rules

## Lean execution (owner preference)

- Start with the active prompt, this file and its milestone spec. Read other docs only when the task needs them. Inspect relevant repository files once; no full-repository or repeated reference audit. Reuse the previous milestone report. Do not read the entire HTML source or all reference images for infrastructure work.
- Implement first, then run the small check set in `docs/development/TESTING-STRATEGY.md` once at the end of the milestone. During implementation, run targeted checks only to diagnose a real issue. Do not repeat passing checks, spawn redundant review agents, generate exhaustive logs, screenshots or reports, or run release builds by default. On failure, fix the relevant issue and rerun the failed check; if blocked, stop with a concise explanation.
- Use brief plans and a final report of at most 12 bullets (or the report template). Record only actual outcomes and important decisions. Update the active milestone report and a short changelog entry; edit other docs only if a contract changes.
- Stop after the active milestone. Owner approval is needed to advance. Never claim unrun tests passed.

## Product constraints

- React Native + Expo + TypeScript + Expo Router; HeroUI Native OSS + Uniwind + Tailwind v4. No competing styling or UI framework. No paid features required.
- Local-first, no required login, no admin access to private financial records, no cloud/telemetry by default. English, PHP, all school roles, daily/weekly/monthly budgets, dedicated education and contextual tips.
- Preserve the original crest and approved HTML prototype. School purple #9D009D. Native UI, no WebView substitute. Minimal premium layout, accessible controls and reduced motion.
- Single authoritative SQLite ledger, safe integer centavos, savings allocations are not expenses, budget limits are not transactions. Never fake financial or security behavior. Keep route files thin; separate domain logic, storage and UI.
- Preserve user edits, reference assets and lockfile; no force installs or unnecessary libraries. Resolve SDK and peer compatibility when changing dependencies. Use locally bundled licensed assets. No secrets in source or reports.
- Read `docs/development/HEROUI-NATIVE-GUIDE.md` when configuring or changing UI integration. Use installed-version APIs and official docs for unfamiliar components, not web HeroUI examples. Native sheet APIs are version-dependent; avoid duplicate sheet systems.

## Active milestone

Phase 05C.4 (Swipeable tab navigation & motion polish) is implemented for owner review. Home → Activity → Budget → Savings → More uses SDK 58 Expo Router js-top-tabs with its native pager; route state remains authoritative. A fixed custom bottom bar preserves icons/labels and follows pager position with a purple indicator. Shared sheet/dialog/selector blockers, keyboard, tutorial, secondary-route focus and data operations disable tab gestures. Tutorial/reduced-motion programmatic transitions are immediate; ordinary settling uses native timing. Existing page components/providers, default Back behavior, launch polish, financial logic and Phase 05C.3 data management remain. Native gesture/layout/APK verification is pending; see `docs/milestones/PHASE-05C.4-REPORT.md`. Stop here for owner review; no further modules, EAS builds or release publishing.
