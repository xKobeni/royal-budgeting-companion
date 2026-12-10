# Development guide — Windows / Android first

## Environment
Use a Node.js LTS version supported by the selected Expo SDK, npm, Git, Android Studio, required Android SDK/platform tools and compatible JDK. Configure emulator or USB debugging on a device. Local iOS native builds require macOS/Xcode. Verify current platform requirements in Expo docs; no assumed installed toolchain.

## Initial setup
Inspect relevant repository files and `git status` once before creating files. In an empty workspace, use the official HeroUI CLI (`npx create-heroui-native-app@latest`) and choose TypeScript/tabs/npm where offered. If docs already occupy the root and the CLI requires a clean destination, scaffold in a temporary sibling directory and safely merge application files into the intended repository, preserving docs/assets and user files. Do not accidentally create a second app. Existing Expo apps use manual integration in `HEROUI-NATIVE-GUIDE.md` instead.

```powershell
node --version
npm --version
git --version
adb --version
npx expo-doctor
npm run start
```

For unsupported native modules or a standalone development runtime (when SDK is configured):

```powershell
npx expo install expo-dev-client
npx expo run:android
npx expo start --dev-client
```

Use `npm ci` for reproducible installation after lockfile creation. Expo Go is only for compatible modules; a successful Metro bundle is not evidence of native execution or fully offline release operation. Use a release-like build for offline verification. Avoid `--force`, unreviewed major upgrades, and arbitrary peer overrides. Record important SDK and UI library versions and blockers only. If blocked, report reproducible commands and error text.

App display name Royal Budgeting Companion; slug `royal-budgeting-companion`; version target `0.1.0`; provisional package identifier clearly documented until owner approves production namespace. Portrait-first, safe areas, system/light/dark mode. Do not claim official signing or verified domain. Configure local fonts/assets and optional dev-only verification route. No backend.

## Coding conventions
Strict TS; consistent aliases; use named small components and pure financial utilities; meaningful names, no unnecessary abstractions, no raw secrets. Keep DB operations outside screens and UI state separate from persisted ledger. Use centralized semantic tokens, no ad-hoc palette. Add focused tests for financial/data changes; update CHANGELOG and the active report, other docs only when needed.

## Expected scripts
`start`, `android`, `lint`, `format`, `format:check`, `test:financial`, `db:generate`, `typecheck`, `doctor`. `test:financial` runs focused ledger and SQLite tests; `db:generate` creates versioned Drizzle migrations. Use actual compatible tooling for implementations. `doctor` should run Expo Doctor; typecheck should run TypeScript no-emit. Run only the checks required by the lean testing strategy at milestone end; report brief outcomes. Future native E2E tests use Maestro when available.
