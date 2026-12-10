# RBC Asset Manifest (Phase 04C)

All animated icons, onboarding illustrations, empty-state illustrations, and Lottie JSON sequences listed below are original project assets authored for Royal Budgeting Companion (project-owned, no third-party unlicensed or remotely hosted artwork).

## Locally bundled Lottie JSON assets
| File | Usage | Colors / Theme notes |
|---|---|---|
| `assets/animations/feedback/success-burst.json` | `AnimatedSuccess` celebration sequence | Uses school purple `#9D009D` / orchid `#B51CB7` and white checkmark; color-filtered dynamically in dark mode via `LottieView` `colorFilters` |
| `assets/animations/financial/coin-drop.json` | `AnimatedIncome` / coin drop accent option | Uses lavender `#F7EAF7` + purple `#9D009D` + orchid ripple |
| `assets/animations/onboarding/sparkle-halo.json` | Gentle halo backdrop accent for onboarding preview | Soft lavender `#F7EAF7` pulse; paired with theme-adaptive SVG artwork |

## Vector + Reanimated assets (`src/components/animated/`)
- **Financial animated components (12)**: `AnimatedWallet`, `AnimatedIncome`, `AnimatedExpense`, `AnimatedPiggyBank`, `AnimatedBudget`, `AnimatedGoal`, `AnimatedChart`, `AnimatedNotification`, `AnimatedCalendar`, `AnimatedEducation`, `AnimatedShield`, `AnimatedSuccess`.
- **Onboarding illustrations (3)**: `OnboardingWalletIllustration`, `OnboardingBudgetIllustration`, `OnboardingGoalsIllustration` — adapted directly from the approved `RBC_Phase03B.html` vector compositions using Uniwind CSS variables so both light and dark themes render cleanly.
- **Empty-state illustrations (5)**: `EmptyTransactionsIllustration`, `EmptyBudgetsIllustration`, `EmptyGoalsIllustration`, `EmptyInsightsIllustration`, `EmptyRemindersIllustration`.
