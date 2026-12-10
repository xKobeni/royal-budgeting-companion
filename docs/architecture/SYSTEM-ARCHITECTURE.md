# System architecture — Phase 04E

The app is a local-first Expo Router application. Home and Activity routes compose RBC UI components and call focused Drizzle repositories; pure centavo/date calculations live in `src/core/financial/`. `src/core/database/` owns the SQLite schema, generated migration bundle, connection setup, local-profile initialization and role-based default category seeding.

```
Expo Router screens
  -> RBC financial components and quick-add sheet
  -> financial repository (validation, SQLite transactions, derived reads)
  -> pure financial calculations
  -> Drizzle ORM / expo-sqlite
  -> local versioned SQLite ledger
```

SQLite is the only authoritative source for financial records. Home summaries and Activity history are read from persisted transactions; successful mutations publish a local revision so visible summaries reload. Repository create/edit/delete operations validate inputs and references, commit atomically, then notify screens. Opening funds have a unique source ID for retry-safe onboarding import.

Onboarding and appearance preferences remain in the existing versioned AsyncStorage repository. On completion and app startup, the persisted profile is mirrored into SQLite, categories are inserted only when their stable IDs are absent, and a pending starting amount is imported before its preference acknowledgment is marked.

No cloud service, login, telemetry, bank connection, backup, complete budget module or savings-goal setup is part of Phase 04E. Native device testing and any future encryption/recovery claims require evidence on a suitable built app.
