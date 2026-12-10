# HeroUI Native + Uniwind — required integration guide

**Reviewed 2026-12-09 against official resources.** This is RBC-specific implementation guidance, not a verbatim vendor manual. Use the installed package version as the authority for API signatures. HeroUI Native is distinct from HeroUI's React web library; this project uses native OSS components only.

## Official documentation for Antigravity (on-demand)
| Resource | URL | Why |
|---|---|---|
| HeroUI Native Quick Start | https://heroui.com/en/docs/native/getting-started/quick-start | Setup, peers and supported imports |
| CLI release | https://heroui.com/en/docs/native/releases/cli-v1-0-0 | Scaffold options |
| Provider | https://heroui.com/en/docs/native/getting-started/provider | Root configuration and overlays |
| Styling | https://heroui.com/en/docs/native/getting-started/styling | Component classes and overrides |
| Theming | https://heroui.com/en/docs/native/getting-started/theming | Semantic tokens, variants, foregrounds |
| Component index | https://heroui.com/en/docs/native/components | Component API discovery |
| Releases | https://heroui.com/en/docs/native/releases | Breaking changes |
| v1.1.1 release | https://heroui.com/en/docs/native/releases/v1-1-1 | TrueSheet migration |
| BottomSheet | https://heroui.com/en/docs/native/components/bottom-sheet | Transaction sheets |
| Input | https://heroui.com/en/docs/native/components/input | Forms and sheet behavior |
| Toast | https://heroui.com/en/docs/native/components/toast | Save and undo feedback |
| HeroUI Native MCP | https://heroui.com/en/docs/native/getting-started/mcp-server | Optional agent documentation tools |
| Official repository | https://github.com/heroui-inc/heroui-native | Source and version tags |
| Official example app | https://github.com/heroui-inc/heroui-native-example | Working native patterns |
| Uniwind quickstart | https://docs.uniwind.dev/quickstart | Metro and CSS entry |
| Uniwind docs index | https://docs.uniwind.dev/llms.txt | Discover current guides |
| Expo | https://docs.expo.dev/ | SDK and native installation |
| Expo Router | https://docs.expo.dev/router/introduction/ | Route/provider setup |
| Reanimated | https://docs.swmansion.com/react-native-reanimated/ | Worklets and animation |

Use Quick Start and relevant provider/styling/theming/Uniwind sections for initial setup. Consult release notes when selecting/upgrading versions. When adding an unfamiliar component, look up its version-matched API as needed; do not fetch every page or repeat known lookups. If an official MCP or documentation tool is available, use it for API lookup; do not require an MCP installation or assume it is configured. Follow its documented setup only with owner authorization when needed. Record chosen version and material compatibility decisions briefly.

## Setup and compatibility
For new projects use `npx create-heroui-native-app@latest` (tabs template, npm) after repository audit. It wires Expo, Uniwind and the provider. For existing projects follow the manual quick start and install compatible HeroUI and required peers rather than overwriting files. Current documented peer families include Reanimated, Worklets, Gesture Handler, Safe Area Context, SVG, tailwind-variants and tailwind-merge. Some overlays additionally need Screens or a native sheet peer. Use the exact installed package's peerDependencies plus Expo SDK compatibility; do not blindly copy peer ranges from a different release. Run Expo Doctor once after dependency setup; use other compatibility commands only if troubleshooting. Follow lean native smoke policy. Expo Go cannot load arbitrary new native modules.

## Uniwind and CSS
Use Tailwind v4 and the scaffold's Metro integration. For a root `global.css`, the project-specific configuration shape is:

```js
const { getDefaultConfig } = require('expo/metro-config');
const { withUniwindConfig } = require('uniwind/metro');
const config = getDefaultConfig(__dirname);
module.exports = withUniwindConfig(config, {
  cssEntryFile: './global.css',
  dtsFile: './src/uniwind-types.d.ts',
});
```

Keep Uniwind as outermost Metro wrapper, adjust paths to actual repository, include generated declarations in TS and start Metro to generate them. Import CSS once from root layout, not registration entry. Do not add NativeWind Babel config. Reanimated/Worklets setup follows selected Expo and Reanimated version separately. Verify class scanning; use static utility names or documented token resolution, not generated dynamic utility strings. HeroUI >=1.0.8 documents self-registration of its CSS sources; older versions may need an explicit `@source` path relative to CSS.

## RBC theme seed
The following is an adaptation of the vendor's semantic theming pattern; test against installed version rather than replacing the complete library theme.

```css
@import 'tailwindcss';
@import 'uniwind';
@import 'heroui-native/styles';

@layer theme {
  @variant light {
    --accent: #9D009D;
    --accent-foreground: #FFFFFF;
    --background: #FAF8FB;
    --foreground: #251B29;
    --surface: #FFFFFF;
    --surface-foreground: #251B29;
    --muted: #716577;
    --border: #E9E2EC;
    --rbc-income: #15803D;
    --rbc-expense: #C62828;
    --rbc-warning: #B45309;
    --rbc-lavender: #F7EAF7;
  }
  @variant dark {
    --accent: #DC77DC;
    --accent-foreground: #25102A;
    --background: #19121C;
    --foreground: #F7F1F8;
    --surface: #261C29;
    --surface-foreground: #F7F1F8;
    --muted: #BBAFBE;
    --border: #3B2D40;
    --rbc-income: #86EFAC;
    --rbc-expense: #FCA5A5;
    --rbc-warning: #FCD34D;
    --rbc-lavender: #38243D;
  }
}
@theme inline {
  --color-rbc-income: var(--rbc-income);
  --color-rbc-expense: var(--rbc-expense);
  --color-rbc-warning: var(--rbc-warning);
  --color-rbc-lavender: var(--rbc-lavender);
}
```

Retain inherited overlay/default/fill/focus and other required tokens; review both light and dark foreground/background pairings. Theme switching should use documented Uniwind APIs, including system mode; persist preference only once implemented. Do not construct a duplicate React theme store with inconsistent values. Navigation/status bar/native gradient must use matching resolved tokens. Test financial colors and text contrast.

## Provider and components
In root layout import CSS and wrap router content in a flex-1 GestureHandlerRootView with HeroUINativeProvider inside it, plus any required safe-area or navigation providers matching official setup. Use the full provider for toast/portal support; raw provider is not the baseline. Keep font scaling and reduced-motion accessibility enabled. Verify actual provider hierarchy, especially overlays and Android back handling. A small smoke screen should exercise button, card, input, switch, checkbox, dialog, toast, icon, gradient, theme change and basic animation; use installed component docs for exact props. Selectors and fields must expose accessible labels and errors. Use a single import strategy consistently; granular exports may reduce bundle size when applied consistently.

| RBC need | Preferred HeroUI component / custom pattern |
|---|---|
| Primary action | Button / PressableFeedback |
| Entry form | TextField, Label, Input, FieldError; custom numeric keypad |
| Category/period selector | Select, Menu, Tabs or RadioGroup as appropriate |
| Preferences | Switch, Checkbox, RadioGroup |
| Card and surface | Card, Surface, Separator; compose native financial components |
| Quick add / edit | BottomSheet or Dialog, version-matched |
| Delete confirmation | Dialog with explicit action and cancel |
| Save/undo | Toast/useToast; undo operates on committed domain data |
| Waiting | Skeleton, Spinner; honest loading/error states |
| Status | Chip / Alert; never color alone |
| Lesson disclosure | Accordion where useful |

## IMPORTANT — bottom sheets are version-dependent
HeroUI Native v1.1.1 (November 18, 2026) changed BottomSheet from Gorhom to `@lodev09/react-native-true-sheet`. This newer API opens via a ref and uses detents and content/header/body/footer parts; it no longer uses the older Trigger/Portal/Overlay and snapPoints approach. TrueSheet requires a native rebuild. Some cached component docs still show older syntax. Check release notes and actual package types before implementing. If the selected version uses TrueSheet, install only the compatible TrueSheet peer through Expo and rebuild; if an older version uses Gorhom, follow that version's API. Never mix the two API generations or force both sheet engines into RBC. Phase 04A only requires working dialog/toast verification; full transaction sheets arrive later.

## Troubleshooting checklist
- Missing utility styles: verify CSS import, root path, Metro wrapper order, generated typings and source scanning; restart Metro with cache cleared if appropriate.
- Native module missing: confirm Expo compatibility and rebuild development client after native dependency changes.
- Overlays not visible: inspect full provider, correct native peer dependencies, safe-area and route hierarchy; verify hardware back and keyboard behavior on device.
- Incorrect theme: confirm selected variant and semantic token definitions, navigation colors and system appearance.
- Type errors: compare installed exported types with matching docs/release notes, not web HeroUI examples.
- Report actual failures; do not silence TypeScript with broad casts or claim success from a web preview.

Source basis: official links above. No complete vendor documentation has been copied into this archive, and these example configs have not been executed in a native RBC project.
