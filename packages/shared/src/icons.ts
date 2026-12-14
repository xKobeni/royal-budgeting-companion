export const RBC_CATEGORY_ICON_OPTIONS = [
  { id: "utensils", label: "Food and dining" },
  { id: "apple", label: "Groceries" },
  { id: "coffee", label: "Coffee" },
  { id: "shopping-cart", label: "Grocery cart" },
  { id: "bus", label: "Bus" },
  { id: "car", label: "Car" },
  { id: "plane", label: "Air travel" },
  { id: "fuel", label: "Fuel" },
  { id: "book", label: "Books" },
  { id: "graduation-cap", label: "Education" },
  { id: "calculator", label: "Calculator" },
  { id: "backpack", label: "School bag" },
  { id: "briefcase", label: "Work" },
  { id: "banknote", label: "Cash" },
  { id: "wallet", label: "Wallet" },
  { id: "receipt", label: "Receipt" },
  { id: "circle-dollar-sign", label: "Money" },
  { id: "home", label: "Home" },
  { id: "lamp", label: "Lighting" },
  { id: "washing-machine", label: "Laundry" },
  { id: "plug", label: "Electricity" },
  { id: "lightbulb", label: "Utilities" },
  { id: "wrench", label: "Repairs" },
  { id: "wifi", label: "Internet" },
  { id: "smartphone", label: "Phone" },
  { id: "laptop", label: "Laptop" },
  { id: "monitor", label: "Computer monitor" },
  { id: "heart", label: "Health" },
  { id: "heart-pulse", label: "Wellness" },
  { id: "pill", label: "Medicine" },
  { id: "stethoscope", label: "Medical care" },
  { id: "hospital", label: "Hospital" },
  { id: "dumbbell", label: "Fitness" },
  { id: "shopping-bag", label: "Shopping" },
  { id: "shirt", label: "Clothing" },
  { id: "gift", label: "Gifts" },
  { id: "store", label: "Store" },
  { id: "tag", label: "Sale" },
  { id: "package", label: "Delivery" },
  { id: "sparkles", label: "Personal goals" },
  { id: "film", label: "Movies" },
  { id: "gamepad-2", label: "Games" },
  { id: "camera", label: "Photography" },
  { id: "clapperboard", label: "Film" },
  { id: "party-popper", label: "Celebration" },
  { id: "trophy", label: "Achievement" },
  { id: "piggy-bank", label: "Savings" },
  { id: "target", label: "Target" },
  { id: "tree-pine", label: "Outdoors" },
  { id: "dog", label: "Dog" },
  { id: "cat", label: "Cat" },
  { id: "paw-print", label: "Pets" },
  { id: "medal", label: "Award" },
  { id: "gem", label: "Jewelry" },
  { id: "umbrella", label: "Rainy day" },
  { id: "compass", label: "Travel" },
  { id: "globe", label: "Global travel" },
  { id: "hand-coins", label: "Income" },
  { id: "landmark", label: "Bank" },
  { id: "trending-up", label: "Growth" },
  { id: "receipt-text", label: "Bills" },
  { id: "footprints", label: "Walking" },
  { id: "shield-plus", label: "Protection" },
  { id: "leaf", label: "Nature" },
  { id: "zap", label: "Power" },
] as const;

export type RbcCategoryIconName = (typeof RBC_CATEGORY_ICON_OPTIONS)[number]["id"];

const LEGACY_ICON_ALIASES: Record<string, RbcCategoryIconName> = {
  "book-open": "book",
  groceries: "shopping-cart",
  medical: "heart",
  piggybank: "piggy-bank",
  piggy_bank: "piggy-bank",
  school: "graduation-cap",
  transportation: "bus",
};

export function isRbcCategoryIconName(value: string): value is RbcCategoryIconName {
  return RBC_CATEGORY_ICON_OPTIONS.some((option) => option.id === value);
}

export function resolveRbcCategoryIcon(value: string): RbcCategoryIconName {
  if (isRbcCategoryIconName(value)) return value;
  return LEGACY_ICON_ALIASES[value] ?? "sparkles";
}

export type RbcCategoryTone = "green" | "orange" | "blue" | "pink" | "gray" | "purple";
