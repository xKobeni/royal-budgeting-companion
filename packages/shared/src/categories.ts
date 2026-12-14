import type { UserRole } from "./preferences.ts";

export interface DefaultCategory {
  id: string;
  kind: "income" | "expense";
  name: string;
  icon: string;
  tone: string;
  sortOrder: number;
  expenseClassification?: "needs" | "wants" | "other" | null;
}

const EXPENSE_CATEGORIES: Omit<DefaultCategory, "kind">[] = [
  {
    id: "expense_food",
    name: "Food & drinks",
    icon: "utensils",
    tone: "orange",
    sortOrder: 1,
    expenseClassification: "needs",
  },
  {
    id: "expense_transport",
    name: "Transport",
    icon: "bus",
    tone: "blue",
    sortOrder: 2,
    expenseClassification: "needs",
  },
  {
    id: "expense_school",
    name: "School & learning",
    icon: "book",
    tone: "purple",
    sortOrder: 3,
    expenseClassification: "needs",
  },
  {
    id: "expense_mobile",
    name: "Mobile & data",
    icon: "smartphone",
    tone: "pink",
    sortOrder: 4,
    expenseClassification: "wants",
  },
  {
    id: "expense_household",
    name: "Household",
    icon: "home",
    tone: "gray",
    sortOrder: 5,
    expenseClassification: "needs",
  },
  {
    id: "expense_shopping",
    name: "Shopping",
    icon: "shopping-bag",
    tone: "orange",
    sortOrder: 6,
    expenseClassification: "wants",
  },
  {
    id: "expense_health",
    name: "Health & care",
    icon: "heart",
    tone: "pink",
    sortOrder: 7,
    expenseClassification: "needs",
  },
  {
    id: "expense_other",
    name: "Other expense",
    icon: "receipt",
    tone: "gray",
    sortOrder: 8,
    expenseClassification: "other",
  },
];

const INCOME_CATEGORIES: Record<UserRole, Omit<DefaultCategory, "kind">[]> = {
  student: [
    { id: "income_allowance", name: "Allowance", icon: "wallet", tone: "green", sortOrder: 1 },
    { id: "income_scholarship", name: "Scholarship", icon: "book", tone: "blue", sortOrder: 2 },
    { id: "income_gift", name: "Gift", icon: "heart", tone: "pink", sortOrder: 3 },
    { id: "income_other", name: "Other income", icon: "sparkles", tone: "purple", sortOrder: 4 },
  ],
  teacher: [
    { id: "income_salary", name: "Salary", icon: "briefcase", tone: "green", sortOrder: 1 },
    { id: "income_allowance", name: "Allowance", icon: "wallet", tone: "blue", sortOrder: 2 },
    { id: "income_other", name: "Other income", icon: "sparkles", tone: "purple", sortOrder: 3 },
  ],
  schoolStaff: [
    { id: "income_salary", name: "Salary", icon: "briefcase", tone: "green", sortOrder: 1 },
    { id: "income_wages", name: "Wages", icon: "wallet", tone: "blue", sortOrder: 2 },
    { id: "income_other", name: "Other income", icon: "sparkles", tone: "purple", sortOrder: 3 },
  ],
};

export function getDefaultCategories(role: UserRole): DefaultCategory[] {
  return [
    ...INCOME_CATEGORIES[role].map((category) => ({ ...category, kind: "income" as const })),
    ...EXPENSE_CATEGORIES.map((category) => ({ ...category, kind: "expense" as const })),
  ];
}
