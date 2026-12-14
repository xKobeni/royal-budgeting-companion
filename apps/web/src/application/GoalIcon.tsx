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
  ChevronDown,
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
import { useState } from "react";
import { RbcCard, RbcTextField } from "./components";
import {
  RBC_CATEGORY_ICON_OPTIONS,
  type RbcCategoryIconName,
  type RbcCategoryTone,
} from "../../../../packages/shared/src/icons.ts";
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
export function GoalIcon({
  icon,
  tone = "purple",
}: {
  icon: RbcCategoryIconName;
  tone?: RbcCategoryTone;
}) {
  const Icon = ICON_COMPONENTS[icon];
  return (
    <span className="rbc-financial-icon" data-tone={tone} aria-hidden="true">
      <Icon size={19} color="currentColor" />
    </span>
  );
}

export function RbcIconPicker({
  label,
  icon,
  onChange,
  tone,
  disabled,
}: {
  label: string;
  icon: RbcCategoryIconName;
  tone?: RbcCategoryTone;
  onChange: (icon: RbcCategoryIconName) => void;
  disabled: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState("");
  const selected = RBC_CATEGORY_ICON_OPTIONS.find((option) => option.id === icon);
  const options = RBC_CATEGORY_ICON_OPTIONS.filter((option) =>
    option.label.toLowerCase().includes(search.trim().toLowerCase())
  );
  return (
    <div className="rbc-financial-stack">
      <span className="rbc-field-label">{label}</span>
      <button
        type="button"
        aria-label={`${label}: ${selected?.label}`}
        aria-expanded={expanded}
        disabled={disabled}
        className="rbc-goal-icon-trigger"
        onClick={() => setExpanded(!expanded)}
      >
        <span className="rbc-plan-icon-label">
          <GoalIcon icon={icon} tone={tone} />
          {selected?.label}
        </span>
        <ChevronDown size={18} color="currentColor" />
      </button>
      {expanded && (
        <RbcCard className="rbc-financial-stack">
          <RbcTextField
            label="Search icons"
            type="search"
            value={search}
            disabled={disabled}
            onChange={(event) => setSearch(event.target.value)}
          />
          {options.length ? (
            <div className="rbc-goal-icon-grid">
              {options.map((option) => (
                <button
                  type="button"
                  key={option.id}
                  aria-label={option.label}
                  aria-pressed={option.id === icon}
                  disabled={disabled}
                  onClick={() => {
                    onChange(option.id);
                    setExpanded(false);
                    setSearch("");
                  }}
                >
                  <GoalIcon icon={option.id} tone={tone} />
                </button>
              ))}
            </div>
          ) : (
            <p>No matching icons.</p>
          )}
        </RbcCard>
      )}
    </div>
  );
}
