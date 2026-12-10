# RBC design system — Royal Minimal

Owner approved the Phase 03B HTML visual direction. The original school crest is in `../../assets/branding/school-logo.png`. Use it unchanged on welcome/About/institutional attribution. The simplified crown-wallet application icon remains a proposed/temporary concept; final production icon requires owner approval. Do not distort the crest or invent an official identity.

| Token | Light | Dark starting value |
|---|---|---|
| Accent | #9D009D | #DC77DC |
| Accent text | #FFFFFF | #25102A |
| Background | #FAF8FB | #19121C |
| Surface | #FFFFFF | #261C29 |
| Foreground | #251B29 | #F7F1F8 |
| Muted | #716577 | #BBAFBE |
| Border | #E9E2EC | #3B2D40 |
| Lavender surface | #F7EAF7 | #38243D |
| Income | #15803D | #86EFAC |
| Expense | #C62828 | #FCA5A5 |
| Warning | #B45309 | #FCD34D |

Brand accents: bright orchid #B51CB7, royal plum #590B69, deep plum #410641, silver #BFBFBF. Purple sampled from supplied crest; supporting colors are design choices. Use restrained orchid-to-purple-to-plum gradient on main header and occasional illustrations; mostly white/neutral content surfaces. Use HeroUI semantic tokens and map custom financial tokens in Uniwind; no competing theme system. Test contrast and readable chart palettes. Light/dark/system modes; maintain text labels/signs in addition to status colors.

Typography: Plus Jakarta Sans (bundle licensed fonts; fallback to system if unavailable). Responsive defaults: page titles 22–24 sp, section headings 16–18 sp, body 14 sp, supporting text 12–13 sp, button labels 14–15 sp, balances 32–36 sp and transaction-entry amounts 32 sp. Preserve system font scaling. Aim for 44–48 dp touch targets, standard buttons 44–48 dp, primary buttons 48–52 dp and numeric keys 48–52 dp. Use 16 dp screen padding, 12–16 dp card padding, 8–16 dp general spacing, 16–24 dp card radii and 24–28 dp sheet radii where supported. Rounded outline icons plus selective duotone artwork, subtle borders/shadows and purposeful whitespace. Responsive to safe areas and compact Android screens.

Reference 01: gradient balance header, white rounded content panel, minimal activity list/statistics. Reference 02: large amount and keypad, budget progress, quick-add action. Reference 03: uncluttered onboarding, one clear CTA, large illustrated financial concepts. Preserve functional hierarchy, not pixel-copying third-party designs. Use `RBC_Phase03B.html` for exact approved prototype flow; document native deviations.

Reusable component plan: screen shell, header, bottom navigation, balance panel, financial summary, transaction row, category icon, progress bar/ring, goal card, amount keypad, period selector, empty/error state, tip card, sheet/dialog, confirmation/undo toast, chart legend, settings row. HeroUI provides general buttons, inputs, selection controls, card, dialog, toast and tabs; compose custom RBC-specific pieces around them. Review components in a dev-only lab before feature integration.

## Implemented Phase 04B tokens and components
- **Centralized tokens (`src/global.css`, `src/theme/tokens.ts`, `src/theme/MotionPreferenceContext.tsx`)**: Light/dark Uniwind semantic palette (`#9D009D` / `#DC77DC` accent, financial status tokens, 6 category icon surface/foreground pairs), `RBC_TYPOGRAPHY`, `RBC_SPACING`, `RBC_RADIUS`, `RBC_ELEVATION`, `RBC_ICON_SIZES`, `RBC_DIMENSIONS`, `RBC_MOTION`, and system + override reduced-motion context.
- **General UI (`src/components/ui/`)**: `RbcButton`, `RbcIconButton`, `RbcCard`, `RbcScreen`, `RbcScreenHeader`, `RbcSectionHeader`, `RbcTextField`, `RbcChip`, `RbcSegmentedControl` (wrapping HeroUI `Tabs`), `RbcBottomSheet` (wrapping TrueSheet-backed HeroUI `BottomSheet`), `RbcConfirmationDialog` (wrapping HeroUI `Dialog`), `RbcEmptyState`, `RbcProgressBar` (Reanimated, reduced-motion aware), and `RbcToast` / `useRbcToast`.
- **Financial UI (`src/components/financial/` & `src/utils/currency.ts`)**: `BalanceHeader`, `FinancialSummary`, `CurrencyText`, `TransactionRow`, `CategoryIcon`, `CategorySelector`, `AmountKeypad` (pure string-to-centavo parsing, max 2 decimals, optional `expo-haptics`), `QuickAddButton`, `QuickAddSheet`, `BudgetProgressCard`, `SavingsGoalCard`, `FinancialTipCard`, and `PeriodSelector`.
- **Prototype deviations**: Bottom sheet uses HeroUI Native's native `@lodev09/react-native-true-sheet` ref API (`present()` / `dismiss()`) instead of a web CSS slide-up sheet; progress ring is deferred until chart/SVG phase (`RbcProgressBar` covers linear meters).

## Phase 04C.1 UI refinements
- **Sheets**: Use HeroUI Native v1.1.1+ `BottomSheet` backed by TrueSheet v4, not Gorhom snap points. Set a theme-aware opaque `surface` background, dim only the screen behind it, use rounded corners and automatic insets, and provide TrueSheet's `scrollableRef` for a bounded body. Keep the header and optional footer sticky; the footer must remain usable while the body scrolls or the keyboard is open. The non-native fallback is an edge-to-edge React Native `Modal` with an opaque surface and safe-area-aware bottom padding.
- **Quick add**: Keep the amount and keypad prominent, select expense/income categories or a valid savings goal by type, and keep the note optional. Confirm success only after the local SQLite transaction commits; retain entered values and show an explicit error if persistence fails. If no savings goal exists, explain that goal setup is deferred and do not save a pretend transfer.
- **Headers/navigation**: The Home header is a compact school-purple treatment with the original crest. Secondary screens use compact neutral title bars; the five tab destinations have equal widths, compact labels and a 50 dp quick-add button above the safe-area-aware bar. Keep the Component Lab visibly development-only.
- **Alignment and sizing**: Shared buttons, chips, segmented tabs and selectors use centered labels, consistent typography and clear disabled states. Respect dynamic type; scroll or wrap content rather than clipping controls at small window heights.
