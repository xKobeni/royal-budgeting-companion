# Royal Budgeting Companion — Documentation v0.2 — Antigravity
**Baseline: 2026-12-09 | Next implementation: Phase 04A | Status: specification, not native code**

RBC is a local-first mobile budgeting and financial literacy companion for the Royal British College community. The owner approved the Phase 03B HTML prototype and selected React Native, HeroUI Native and Uniwind. Android-first development, Expo, and the remaining library selections are the recommended implementation baseline. This package contains instructions and original reference assets, not an initialized Expo application.

## Start here
1. Extract this archive into the intended repository (or copy its contents into the existing repository, reviewing conflicts first).
2. Open that workspace in Antigravity. Direct the agent to `AGENTS.md` and the active prompt; use the HeroUI guide and other docs as needed.
3. Submit `prompts/PHASE-04A-ANTIGRAVITY.md` to Antigravity. Do not create a second nested app if a project already exists.
4. Review the brief report using `docs/milestones/PHASE-04A-REPORT.md`; perform the owner smoke test if native verification was deferred. Stop for owner review before Phase 04B.

## Document map
- `docs/product/`: approved requirements, features and roadmap.
- `docs/architecture/`: stack, architecture, data model, financial rules and privacy.
- `docs/design/`: visual system, screen registry and animation rules.
- `docs/development/`: setup, official HeroUI/Uniwind references, testing and coding conventions.
- `docs/milestones/`: Phase 04A scope and blank evidence report.
- `docs/reference/`: unchanged original proposal, HTML prototype and three visual references; original crest in `assets/branding/`.
- `prompts/`: copy-ready agent implementation brief.

## Reference precedence
Owner-approved decisions override the older proposal where they explicitly conflict (purple rather than green; native mobile rather than a web app). Use the HTML as the approved design and interaction reference, not production source code. Native platform constraints and financial safety rules take precedence over prototype shortcuts; document any deviations for owner review. Do not silently change approved requirements.

HeroUI guide is a project-specific synthesis with links to official documentation, not a full copy of third-party documentation. Versions and APIs must be verified at install time. No native build or test was performed in preparing this archive.
