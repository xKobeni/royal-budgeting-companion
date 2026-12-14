import {
  Apple,
  Backpack,
  Banknote,
  BookOpen,
  Briefcase,
  Bus,
  Calculator,
  Camera,
  Car,
  Cat,
  CircleDollarSign,
  Clapperboard,
  Coffee,
  Compass,
  Dog,
  Dumbbell,
  Film,
  Footprints,
  Fuel,
  Gamepad2,
  Gem,
  Gift,
  Globe,
  GraduationCap,
  HandCoins,
  Heart,
  HeartPulse,
  Hospital,
  Home,
  Lamp,
  Landmark,
  Laptop,
  Leaf,
  Lightbulb,
  Medal,
  Monitor,
  Package,
  PartyPopper,
  PawPrint,
  PiggyBank,
  Pill,
  Plane,
  Plug,
  Receipt,
  ReceiptText,
  ShieldPlus,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Stethoscope,
  Store,
  Tag,
  Target,
  TreePine,
  TrendingUp,
  Trophy,
  Umbrella,
  Utensils,
  Wallet,
  WashingMachine,
  Wifi,
  Wrench,
  Zap,
} from "lucide-react-native";
import type { JSX } from "react";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";

import { RBC_DIMENSIONS } from "@/theme/tokens";
import { resolveRbcCategoryIcon, type RbcCategoryIconName } from "@/utils/categoryIcons";

import type { RbcCategoryTone } from "../../../packages/shared/src/icons.ts";

export type { RbcCategoryIconName } from "@/utils/categoryIcons";
export type { RbcCategoryTone } from "../../../packages/shared/src/icons.ts";

export interface CategoryIconProps {
  icon: RbcCategoryIconName;
  tone?: RbcCategoryTone;
  size?: "sm" | "md" | "lg";
}

const BG_CLASS_MAP: Record<RbcCategoryTone, string> = {
  green: "bg-rbc-cat-green-bg",
  orange: "bg-rbc-cat-orange-bg",
  blue: "bg-rbc-cat-blue-bg",
  pink: "bg-rbc-cat-pink-bg",
  gray: "bg-rbc-cat-gray-bg",
  purple: "bg-rbc-lavender",
};

const FG_VAR_MAP: Record<RbcCategoryTone, string> = {
  green: "--rbc-cat-green-fg",
  orange: "--rbc-cat-orange-fg",
  blue: "--rbc-cat-blue-fg",
  pink: "--rbc-cat-pink-fg",
  gray: "--rbc-cat-gray-fg",
  purple: "--accent",
};

const ICON_COMPONENTS = {
  apple: Apple,
  backpack: Backpack,
  banknote: Banknote,
  car: Car,
  calculator: Calculator,
  camera: Camera,
  cat: Cat,
  "circle-dollar-sign": CircleDollarSign,
  clapperboard: Clapperboard,
  coffee: Coffee,
  compass: Compass,
  dog: Dog,
  dumbbell: Dumbbell,
  film: Film,
  footprints: Footprints,
  fuel: Fuel,
  "gamepad-2": Gamepad2,
  gem: Gem,
  gift: Gift,
  globe: Globe,
  "graduation-cap": GraduationCap,
  "hand-coins": HandCoins,
  "heart-pulse": HeartPulse,
  hospital: Hospital,
  lamp: Lamp,
  landmark: Landmark,
  laptop: Laptop,
  leaf: Leaf,
  lightbulb: Lightbulb,
  monitor: Monitor,
  package: Package,
  "party-popper": PartyPopper,
  "paw-print": PawPrint,
  pill: Pill,
  plane: Plane,
  plug: Plug,
  "receipt-text": ReceiptText,
  "shield-plus": ShieldPlus,
  shirt: Shirt,
  "shopping-cart": ShoppingCart,
  medal: Medal,
  stethoscope: Stethoscope,
  store: Store,
  tag: Tag,
  target: Target,
  "tree-pine": TreePine,
  "trending-up": TrendingUp,
  trophy: Trophy,
  umbrella: Umbrella,
  "washing-machine": WashingMachine,
  wifi: Wifi,
  wrench: Wrench,
  zap: Zap,
  utensils: Utensils,
  bus: Bus,
  book: BookOpen,
  wallet: Wallet,
  smartphone: Smartphone,
  home: Home,
  heart: Heart,
  "shopping-bag": ShoppingBag,
  "piggy-bank": PiggyBank,
  sparkles: Sparkles,
  receipt: Receipt,
  briefcase: Briefcase,
} satisfies Record<RbcCategoryIconName, typeof Utensils>;

export function CategoryIcon({
  icon,
  tone = "purple",
  size = "md",
}: CategoryIconProps): JSX.Element {
  const rawColor = useCSSVariable(FG_VAR_MAP[tone]);
  const iconColor = typeof rawColor === "string" ? rawColor : "#9D009D";
  const IconComponent = ICON_COMPONENTS[resolveRbcCategoryIcon(icon)];

  const boxSize = size === "sm" ? 34 : size === "lg" ? 48 : RBC_DIMENSIONS.categoryBadgeSize;
  const iconSize = size === "sm" ? 16 : size === "lg" ? 22 : 19;

  return (
    <View
      className={`items-center justify-center rounded-2xl ${BG_CLASS_MAP[tone]}`}
      style={{ width: boxSize, height: boxSize }}
    >
      <IconComponent size={iconSize} color={iconColor} />
    </View>
  );
}
