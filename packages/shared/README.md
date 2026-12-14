# RBC shared financial core — Phase 07C

Dependency-free TypeScript source consumed directly by native and web Metro builds. No React, UI, Expo, Drizzle, SQL, IndexedDB or filesystem imports belong in `src/`. No package installation or emitted library build is required. Existing native imports remain supported through compatibility modules under `src/core`, `src/storage` and `src/utils` at the repository root.

- `currency`, `ledger`, `periods`, `budgets`, `analytics`: authoritative existing calculation/input behavior.
- `preferences`, `icons`, `categories`: defaults, validation and stable identifiers; persistence stays in adapters.
- `contracts`, `entities`: neutral public DTOs and exact portable raw-record shapes.
- `rules`, `financialCore`, `constraints`: shared command decisions and SQLite-equivalent constraint checks. The core operates on a **transaction-scoped working set**, not an alternative database. A failed command may alter that working set; adapters must discard it and roll back the storage transaction.
- `savingsHistory`: same-day net balances, pointwise historical non-worsening validation and legacy diagnostics; used by both repositories without schema changes.
- `backup`: application `com.rbc.royalbudgetingcompanion`, format 1 / portable schema 3, exact established validation, parse/serialize and snapshot construction. File handling and native recovery remain outside this package.

From the repository root:

```powershell
node node_modules/typescript/bin/tsc --noEmit -p packages/shared/tsconfig.json
npm run test:shared
npm run test:phase07c
```

`tests/parity/scenario.mjs` executes the same operations against the native compatibility adapter and real browser IndexedDB. `native-baseline.json` was captured from the original native repository before extraction, with a deterministic clock/ID sequence; its SHA file identifies that original source after LF normalization. It is a synthetic oracle, not personal data and not an expected-results generator to rerun after mismatches. Do not silently update it to accept a regression.

Phase 07C.1 intentionally rejects the original oracle's withdrawal before funding. `tests/parity/historicalOracle.mjs` asserts that rejection and unchanged state, then loads the frozen rows through the legacy backup path so the remaining original observations still match. The original scenario, JSON and source hash remain untouched. Separate `savings-integrity-expectations.json` and the common executable integrity fixture define the owner-authorized correction; native SQLite and browser IndexedDB run the same expectations. Legacy backup acceptance remains unchanged. See financial rules and `docs/milestones/PHASE-07C.1-REPORT.md` for the repair policy and review gate. Existing currency-input sanitation/truncation remains unchanged.
