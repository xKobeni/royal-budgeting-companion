# Technology stack — selected and implemented

| Stage | Technology |
|---|---|
| Core | Expo SDK 58, React Native, TypeScript, Expo Router, HeroUI Native OSS, Uniwind, Tailwind CSS v4 |
| Native peers | Reanimated, Worklets, Gesture Handler, Safe Area Context, SVG, Screens, Lucide, Expo Font, Expo Linear Gradient, Expo Haptics |
| 04D | Expo Splash Screen, AsyncStorage for versioned onboarding and appearance preferences |
| 04E | `expo-sqlite` `~58.0.18`, `drizzle-orm` `^0.45.4`, `drizzle-kit` `^0.31.11`, and `babel-plugin-inline-import` for bundling versioned SQL migrations |
| Later | Goal/budget management, category CRUD, backup/recovery, analytics and optional notification modules only at their approved milestones |
| Quality | TypeScript no-emit, focused Node financial/database tests, Expo Doctor, ESLint, Prettier; native Maestro/E2E when a suitable runtime is available |

Use the committed lockfile as the exact resolved dependency source. Expo SQLite stores the local authoritative ledger; Drizzle schema and generated migrations are version-controlled. The initial financial/date engine is pure TypeScript and deliberately adds no date or property-test dependency.

Avoid NativeWind, React Native Reusables, Paper or other competing component systems. Use HeroUI Native's installed-version sheet implementation. HeroUI v1.1.1 documents TrueSheet; this project uses the existing TrueSheet-backed wrapper and Expo Go Modal fallback. Do not install a second sheet engine.

No Firebase, Supabase, paid UI tiers, ads, external financial APIs or required account. No backup, SQLCipher or encryption claim is included in Phase 04E. Record licenses for bundled fonts and animation assets. Use dependency audit output as evidence, not an excuse for unreviewed major upgrades.
