# RBC — Antigravity implementation rules

## Lean Development Mode

- Minimize token consumption and unnecessary tool calls.
- Inspect only files directly relevant to the task.
- Do not reread all historical milestone reports.
- Reuse existing components, utilities and architectural patterns.
- Avoid unrelated refactoring and dependency installation.
- Do not generate extensive plans or implementation commentary.
- Run typecheck and focused tests for changed behavior.
- Use Chromium for routine browser testing. Reserve Firefox and WebKit for compatibility milestones.
- Do not generate screenshots unless requested or necessary to diagnose a visual issue.
- Avoid repeated production exports and builds.
- Never skip essential financial-integrity or data-loss prevention checks.
- Keep completion reports under 300 words where practical.
- Let the owner perform routine visual and interaction testing.
- Stop after completing the authorized scope.

Apply this policy to all subsequent RBC development phases.

## Lean execution (owner preference)

- Start with the active prompt, this file and its milestone spec. Read other docs only when the task needs them. Inspect relevant repository files once; no full-repository or repeated reference audit. Reuse the previous milestone report. Do not read the entire HTML source or all reference images for infrastructure work.
- Implement first, then run the small check set in `docs/development/TESTING-STRATEGY.md` once at the end of the milestone. During implementation, run targeted checks only to diagnose a real issue. Do not repeat passing checks, spawn redundant review agents, generate exhaustive logs, screenshots or reports, or run release builds by default. On failure, fix the relevant issue and rerun the failed check; if blocked, stop with a concise explanation.
- Use brief plans and a final report of at most 12 bullets (or the report template). Record only actual outcomes and important decisions. Update the active milestone report and a short changelog entry; edit other docs only if a contract changes.
- Stop after the active milestone. Owner approval is needed to advance. Never claim unrun tests passed.

## Product constraints

- React Native + Expo + TypeScript + Expo Router; HeroUI Native OSS + Uniwind + Tailwind v4. No competing styling or UI framework. No paid features required.
- Local-first, no required login, no admin access to private financial records, no cloud/telemetry by default. English, PHP, all school roles, daily/weekly/monthly budgets, dedicated education and contextual tips.
- Preserve the original crest and approved HTML prototype. School purple #9D009D. Native UI, no WebView substitute. Minimal premium layout, accessible controls and reduced motion.
- Android retains its single authoritative SQLite/Drizzle ledger. Architecture B uses a separate web frontend with IndexedDB authoritative per browser origin/context and portable Android/PWA backup contracts. Phase 07C places shared financial logic/DTOs/codec in `packages/shared`; native compatibility paths retain existing callers. Safe integer centavos; savings allocations are not expenses; budget limits are not transactions. Never fake financial or security behavior. Keep route files thin; separate domain logic, storage and UI.
- Preserve user edits, reference assets and lockfile; no force installs or unnecessary libraries. Resolve SDK and peer compatibility when changing dependencies. Use locally bundled licensed assets. No secrets in source or reports.
- Read `docs/development/HEROUI-NATIVE-GUIDE.md` when configuring or changing UI integration. Use installed-version APIs and official docs for unfamiliar components, not web HeroUI examples. Native sheet APIs are version-dependent; avoid duplicate sheet systems.

## Active milestone

The owner authorized Phase 07G for cross-platform release verification and confirmed regression fixes. Record automated and physical-device results separately in `docs/development/PHASE-07G-VERIFICATION.md`. Build with `npm run build` from `apps/web` so the manifest and verified release cache are generated. Keep service-worker updates waiting until prior clients close. Cache cleanup may remove only RBC release caches. Preserve IndexedDB, financial rules, backup format 1/schema 3, downloaded files and Android behavior.

The browser also exposes protected `/analytics`, `/categories`, `/settings`, `/help`, `/privacy` and `/about` routes. `/proof` and `/repository-lab` require `EXPO_PUBLIC_RBC_TECHNICAL_ROUTES=1` and must stay disabled in public deployments. Keep `packages/shared` in EAS uploads and `/apps/web/` excluded.

Stop for owner approval after Phase 07G. Phase 07H and deployment await separate authorization.
