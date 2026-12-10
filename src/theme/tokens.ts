import type { ViewStyle } from "react-native";

export const RBC_APP_META = {
  displayName: "Royal Budgeting Companion",
  shortName: "RBC",
  version: "0.1.0",
  provisionalAndroidPackage: "com.rbc.royalbudgetingcompanion.provisional",
  currencyCode: "PHP",
  currencySymbol: "₱",
} as const;

export const RBC_BRAND_COLORS = {
  schoolPurple: "#9D009D",
  brightOrchid: "#B51CB7",
  royalPlum: "#590B69",
  deepPlum: "#410641",
  silver: "#BFBFBF",
} as const;

export const RBC_GRADIENTS = {
  lightHeader: ["#A00CA1", "#8B128F", "#590B69"] as const,
  darkHeader: ["#7A127D", "#590B69", "#410641"] as const,
  fab: ["#B51CB7", "#760076"] as const,
} as const;

export const RBC_FONT_FAMILIES = {
  regular: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  semiBold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
} as const;

export const RBC_TYPOGRAPHY = {
  balanceDisplay: { fontSize: 36, lineHeight: 42, fontFamily: RBC_FONT_FAMILIES.bold },
  transactionAmount: { fontSize: 32, lineHeight: 40, fontFamily: RBC_FONT_FAMILIES.bold },
  pageTitle: { fontSize: 24, lineHeight: 30, fontFamily: RBC_FONT_FAMILIES.bold },
  headingLg: { fontSize: 24, lineHeight: 30, fontFamily: RBC_FONT_FAMILIES.bold },
  headingMd: { fontSize: 22, lineHeight: 28, fontFamily: RBC_FONT_FAMILIES.bold },
  sectionHeading: { fontSize: 18, lineHeight: 24, fontFamily: RBC_FONT_FAMILIES.semiBold },
  sectionLabel: { fontSize: 16, lineHeight: 22, fontFamily: RBC_FONT_FAMILIES.semiBold },
  body: { fontSize: 14, lineHeight: 20, fontFamily: RBC_FONT_FAMILIES.regular },
  bodySm: { fontSize: 14, lineHeight: 20, fontFamily: RBC_FONT_FAMILIES.regular },
  supporting: { fontSize: 13, lineHeight: 18, fontFamily: RBC_FONT_FAMILIES.regular },
  caption: { fontSize: 12, lineHeight: 16, fontFamily: RBC_FONT_FAMILIES.medium },
  button: { fontSize: 15, lineHeight: 20, fontFamily: RBC_FONT_FAMILIES.semiBold },
} as const;

export const RBC_SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  screen: 16,
  xl: 24,
  xxl: 32,
} as const;

export const RBC_RADIUS = {
  sm: 10,
  md: 14,
  card: 20,
  fab: 20,
  sheet: 28,
  pill: 999,
} as const;

export const RBC_ICON_SIZES = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 22,
  xl: 26,
} as const;

export const RBC_DIMENSIONS = {
  touchTargetMin: 48,
  buttonHeight: 48,
  primaryButtonHeight: 52,
  fabSize: 50,
  tabBarHeight: 60,
  keypadKeyHeight: 50,
  categoryBadgeSize: 40,
} as const;

export const RBC_MOTION = {
  pressMs: 120,
  quickAddMs: 140,
  tabMs: 160,
  balanceMs: 220,
  sheetMs: 260,
  progressMs: 340,
  receiptCheckMs: 420,
  incomeCoinMs: 520,
  piggyDropMs: 560,
  celebrationMs: 650,
  floatCycleMs: 2200,
  emptyGentleMs: 1800,
} as const;

export const RBC_ANIMATION_SIZES = {
  iconSm: 32,
  iconMd: 44,
  iconLg: 56,
  emptyState: 132,
  onboarding: 220,
} as const;

export const RBC_ELEVATION: Record<"card" | "fab" | "tabBar", ViewStyle> = {
  card: {
    shadowColor: "#410641",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  fab: {
    shadowColor: "#9D009D",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
    elevation: 6,
  },
  tabBar: {
    shadowColor: "#410641",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 8,
  },
};
