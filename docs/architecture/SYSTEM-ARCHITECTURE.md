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

## Phase 05C.3 — data management

`src/core/dataManagement/backup.ts` owns portable format validation, snapshots, parameterized replacement and recovery. `nativeDataManagement.ts` owns Expo File/Directory, document-picker and sharing adapters. More/onboarding compose a shared component using the existing RbcBottomSheet backend.

The process-wide operation gate excludes overlapping exports, picker reads, restore/delete/recovery and asynchronous preference writes. Every synchronous financial mutation and profile initializer checks the gate. Preference saves hold a writer lease through SQLite synchronization and opening-fund acknowledgment. Snapshot preference reads plus a synchronous SQLite read transaction therefore observe one state. Backups contain raw records and preferences, never authoritative calculated totals. Format 1/schema 3 maps to the three existing Drizzle migrations; no schema migration was needed.

Replace/delete commits all six authoritative tables and `app_metadata[rbc.data-operation]` in one SQLite transaction. Before commit, failures retain the old database. After commit, the journal is the durable decision to roll forward: write target AsyncStorage preferences, remove app-private import/export files, and (for deletion) checkpoint/VACUUM/checkpoint. Remove the marker only after all steps succeed. Startup recovers before preference hydration/profile initialization. Recovery waits for the operation/writer gate to become idle and shares one pending promise across repeated startup calls; replacement requests profile reload only after releasing its operation lock. Failed recovery keeps startup gated and retryable. Recovery writes are idempotent. An opaque operation surface hides summaries during replacement; after commit, profile providers/screens/forms/tutorial state are unmounted and the stack resets to the startup route. Stable IDs and the opening source prevent duplication. Unchanged profiles retain their original updatedAt during initialization.

SDK 58 File.write is asynchronous: export awaits its completion before readback. Last-backup creation time is recorded only after successful file write/readback, independently of sharing outcome. The app cannot confirm external saving. Share cache files remain until next startup or explicit restore/delete because Android may resolve sharing before the target reads the URI. Unique per-export cache folders prevent later exports overwriting an outstanding URI. Failed export files and imported picker copies are removed on error/read completion; external paths are never deleted.

`PRAGMA secure_delete=ON` applies to the ledger connection. Deletion uses Expo SQLite getFirstSync for non-busy WAL checkpoints (finalized before the next statement), and native execSync for VACUUM; the journal remains pending if cleanup fails. This reduces SQLite page/WAL remnants; it is not forensic erasure of flash, OS snapshots, AsyncStorage internals, exports or memory. A local Expo plugin writes legacy backup exclusions and modern cloud/device-transfer exclusions with allowBackup=false. A new binary is required; Metro cannot change native backup policy. Earlier OS backup sets cannot be retroactively erased by RBC.

Official adapter references: [FileSystem](https://docs.expo.dev/versions/latest/sdk/filesystem/), [DocumentPicker](https://docs.expo.dev/versions/latest/sdk/document-picker/), [Sharing](https://docs.expo.dev/versions/latest/sdk/sharing/). Android policy basis: [Auto Backup](https://developer.android.com/identity/data/autobackup).

Direct backup export also supports a native selected Directory: create a non-colliding JSON document, await and verify its contents, then record creation time and confirm saving. It does not depend on sharing availability. The directory picker grants scoped destination access; cancellation does not write, and only a newly created incomplete document is eligible for failure cleanup. Shared and directly saved copies have distinct user-facing outcomes. See the installed-version [Directory API](https://docs.expo.dev/versions/latest/sdk/filesystem/#directory).

Restore imports use SDK 58 File.pickFileAsync and the returned File object directly. Android DocumentPicker's context.cacheDir copy is avoided because it can lie outside the experience sandbox in Expo Go. Picker-granted content URIs stay with FileSystem rather than being converted to filesystem paths. Size/JSON validation is unchanged, and external originals are never removed during import cleanup.
