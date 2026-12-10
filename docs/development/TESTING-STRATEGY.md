# Lean testing strategy

## Default workflow

Use the smallest relevant check set once at the end of each milestone. No repeated successful commands, blanket audits, full regression suites, routine screenshots, browser automation, or native rebuilds for simple UI changes. Fix failures and rerun affected checks only. Keep existing tests intact. Do not suppress errors or weaken tests to pass.

## Phase 04A

- Run `npm run typecheck` once after implementation.
- Run `npx expo-doctor` once after initial dependency setup (rerun only if relevant dependencies change or it fails). Use `npx expo install --check` or `npm ls` only to investigate a compatibility issue not resolved by Doctor.
- Perform one short Android smoke test if an already available device/emulator can run the app: startup, tabs, theme switch, one representative HeroUI control and animation. Do not provision an emulator or trigger a costly native build solely to obtain evidence. If unavailable, defer to owner and give run instructions. No screenshot requirement.
- Set up lint/format scripts if supported by scaffold; no compulsory formatting sweep, full lint or Jest suite at 04A. Do not install a testing framework solely for placeholder screens. Add focused automated tests when actual domain logic arrives.

## Subsequent milestones

- UI-only changes: typecheck and one targeted manual smoke check if available; test theme/accessibility where affected. No full app regression by default.
- Financial changes: focused automated cases for centavo arithmetic, date boundaries, ledger balance, budget/savings conservation and invalid input as applicable. Run relevant tests and typecheck. Do not skip correctness tests to save tokens.
- Database/backup changes: targeted persistence, migration, rollback, corruption/recovery tests as applicable. Native security must be verified on a suitable build/device; do not claim encryption from mock tests.
- Phase 04E financial changes: run `npm run test:financial` for integer-centavo ledger/date cases and SQLite migration, initialization, persistence, idempotency, goal-reference and CRUD cases; run `npm run typecheck` once. Run Expo Doctor once because Expo SQLite/Drizzle dependencies changed. Attempt one native add-income/add-expense/edit/restart smoke test only if an Android runtime is already available; otherwise report NOT TESTED and request owner verification.
- Phase 04F budgets/savings: run `npm run test:financial` for daily/weekly/monthly boundaries, category and overall budget usage, recalculation after transaction edits/deletes, effective-date history, goal contributions/withdrawals, excess-withdrawal prevention and archive fund preservation; run `npm run typecheck` once. Run Expo Doctor only if dependencies or native configuration change. Perform one short native budget/savings/Quick Add smoke test if an Android runtime is already available; otherwise report NOT TESTED and request owner verification.
- Phase 04G More/analytics/settings: run `npm run test:phase04g` for local-date analytics aggregation/comparisons, category create/rename/archive/restore and reference preservation, and preference migration/persistence; run `npm run typecheck` once. Prefer existing SVG/Reanimated dependencies for charts; run Expo Doctor only if native dependencies/configuration change. Perform one short native settings/category/analytics smoke test if an Android runtime is already available; otherwise report NOT TESTED and request owner verification.
- Dependency changes: Expo Doctor once per dependency change batch. Run relevant smoke check if possible.
- Integration (04G) and release (07): broader existing automated suite, lint/typecheck, native representative workflows, offline, privacy, accessibility and recovery tests. Phase 06 covers deeper security/performance hardening. Full coverage is not required at every small milestone.

## Reporting and gates

Record PASS/FAIL/NOT TESTED with one line per check. Missing optional native verification means READY FOR OWNER SMOKE TEST, not verified native readiness. An unresolved required check failure means BLOCKED or PARTIALLY COMPLETE. Never invent results. Owner may approve moving forward with explicitly deferred checks; release gates still require evidence for financial accuracy, storage integrity, security and offline operation.
