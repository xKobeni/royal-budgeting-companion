# RBC web application

Separate Expo Web frontend using Expo Router, HeroUI Native 1.1.2, Uniwind 1.14.1 and the existing Plus Jakarta Sans/crest assets. Android remains at the repository root with its own SQLite/Drizzle implementation and dependency install. No dependency changes are needed.

## Open the owner preview

From PowerShell, with the existing dependencies installed:

```powershell
cd C:\Users\johna\OneDrive\Desktop\RBC_folder\RBC\apps\web
$env:EXPO_PUBLIC_RBC_TECHNICAL_ROUTES='0'
npm run typecheck
npm run build
npm run preview
```

Open **http://127.0.0.1:4173/**. Complete onboarding or restore a portable backup. Home, Activity, Budget, Savings and More use this browser profile's local records. More links to Insights, Categories, Settings, data management and installation.

The tour covers navigation and preferences. Back, Next, Skip, Finish and Escape are supported. Completion or dismissal is persisted.

For Metro development, `npm start` retains the default-disabled technical boundary. It uses a different origin from the production preview. Keep the same hostname/port/browser profile to revisit the same IndexedDB data. Loopback preview does not provision physical-device HTTPS access.

## Vercel production project

In the PWA project, open **Settings → Build and Deployment**. Use these values or leave command overrides off so the repository's `vercel.json` supplies them. [Vercel build settings](https://vercel.com/docs/builds/configure-a-build)

| Setting | Value |
| --- | --- |
| Root Directory | Repository root (leave blank) |
| Framework Preset | Other |
| Node.js Version | 24.x |
| Install Command | `npm ci --prefix apps/web --include=dev` |
| Build Command | `EXPO_PUBLIC_RBC_TECHNICAL_ROUTES=0 npm --prefix apps/web run build` |
| Output Directory | `apps/web/dist` |

Confirm the PWA project is connected to this repository and `rbc-app-companion.vercel.app` is assigned to its production deployment. After approval, deploy the commit containing the root configuration. Open `/`, refresh `/activity`, and confirm `/manifest.json` and `/sw.js` return their files and revalidation headers. Then confirm offline readiness in **More**. Use the existing production hostname to keep access to its IndexedDB data.

## Installation and offline use

Use **More → Install and offline**. Chromium can offer **Install RBC** when its prompt is available. On iPhone or iPad, open RBC in Safari, use Share and Add to Home Screen, then enable Open as Web App if offered. [Apple’s installation instructions](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/27/ios/27).

The first visit needs a connection. After RBC finishes caching, reload once in **More → Install and offline** to enable offline requests in that tab. On a pending update, finish edits and close all RBC tabs and app windows before reopening. The browser activates the new worker after the prior release's controlled windows close. [Service worker update lifecycle](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers).

The production build pins a release using the shell, lazy route bundles, fonts and artwork, all checked against build-time hashes. It caches static files only. Cleanup deletes previous `rbc-pwa-release-` caches and leaves IndexedDB untouched. For future hosting, serve the entire export at the origin root over HTTPS, publish the release together, and serve `/sw.js` and the HTML with revalidation.

## Startup and persistence

`src/application/Application.tsx` owns opening/preferences/new/ready/blocked/external/incompatible/error states and an in-memory onboarding draft above the route boundary. Expo Router owns step URLs and the five tabs; there is no second navigation store. Storage errors never replace existing data. External reset/restoration offers reload, clearing the old draft. Invalidation/focus refreshes state; durable IDB generations reject stale writers even when messages are missed.

`src/storage/financialRepository.ts` uses production `rbc-finances-browser` (physical version 2). `createProfile` checks for an existing profile inside the same readwrite transaction that commits profile, role categories, preferences and opening funds. A losing tab cannot overwrite the first profile or introduce another opening amount. `initialize`/`savePreferences` retain compatibility behavior. `patchPreferences` merges only appearance/motion/tutorial changes into the latest transactional state, preserving unrelated preference fields. Financial rules, schemas and format-1/schema-3 backups are unchanged.

Blank or zero starting funds create no opening or income row. Positive funds use the shared decimal parser, preference validator and stable opening source. The form rejects malformed decimal text before parsing. No cloud, analytics, automatic sync or financial telemetry is introduced. Browser storage remains origin/context specific and subject to clearing or eviction.

## Explicit technical/test boundary

`/proof` retains the Phase 07B synthetic database; `/repository-lab` exposes automated repository fixtures. Both display “Page unavailable” unless built with `EXPO_PUBLIC_RBC_TECHNICAL_ROUTES=1`. Default production exports expose neither `window.rbcProof` nor `window.rbcRepositoryLab`. Never enable the flag publicly. It is a build-time flag, not a URL/local-storage switch. Synthetic records never migrate into production.

With the existing Playwright installation:

```powershell
$env:EXPO_PUBLIC_RBC_TECHNICAL_ROUTES='1'
npm run build
npm test -- tests/application.spec.mjs tests/startupRecovery.spec.mjs tests/repository.spec.mjs tests/savingsHistory.spec.mjs
```

Technical exports omit the PWA worker. Use a separate origin or an isolated browser context for technical testing so an already installed production worker cannot serve its pinned shell. Browser executables must already be installed.

After technical testing, restore the default-disabled owner preview:

```powershell
$env:EXPO_PUBLIC_RBC_TECHNICAL_ROUTES='0'
npm run build
$env:RBC_PRODUCTION_BOUNDARY='1'
npm test -- tests/productionBoundary.spec.mjs
npm run preview
```

The boundary suite requires that explicit test flag and a default production export. Never publish a test-enabled export.

## Boundaries and review

Five routes live under `src/app/(main)`. Startup, onboarding, shell and tutorial are separate components. Browser HTML form/dialog semantics complement HeroUI Native buttons/provider and Uniwind themes; no additional UI framework was added. Crest imports from `../../assets`; Metro blocks native dependencies. Root TypeScript/EAS isolation remains intact.

Physical-device installation prompts, Safari Home Screen behavior, and OS storage retention remain pending owner review. Stop before Phase 07G.

References: [Expo Router navigation](https://docs.expo.dev/router/basics/navigation/), [HeroUI Native Button](https://heroui.com/en/docs/native/components/button), [Uniwind theming](https://docs.uniwind.dev/theming/basics), installed types and native RBC implementations.
