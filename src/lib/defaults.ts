/** Categories seeded for every new user. Icons are keys of the icon map in components/icons.tsx. */
export const DEFAULT_EXPENSE_CATEGORIES = [
  { name: "Food & Drink", color: "#f97316", icon: "utensils" },
  { name: "Transport", color: "#0ea5e9", icon: "car" },
  { name: "Shopping", color: "#ec4899", icon: "shopping-bag" },
  { name: "Bills & Utilities", color: "#8b5cf6", icon: "receipt" },
  { name: "Entertainment", color: "#f43f5e", icon: "film" },
  { name: "Health", color: "#10b981", icon: "heart-pulse" },
  { name: "Education", color: "#6366f1", icon: "graduation-cap" },
  { name: "Home", color: "#f59e0b", icon: "home" },
  { name: "Travel", color: "#14b8a6", icon: "plane" },
  { name: "Loan", color: "#b91c1c", icon: "landmark" },
  { name: "Card Payment", color: "#2563eb", icon: "credit-card" },
  { name: "Other", color: "#64748b", icon: "tag" },
] as const;

export const DEFAULT_INCOME_CATEGORIES = [
  { name: "Salary", color: "#16a34a", icon: "briefcase" },
  { name: "Bonus", color: "#22c55e", icon: "gift" },
  { name: "Investment", color: "#84cc16", icon: "trending-up" },
  { name: "Freelance", color: "#06b6d4", icon: "laptop" },
  { name: "Other income", color: "#64748b", icon: "tag" },
] as const;

export const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  cash: "Cash",
  bank: "Bank account",
  credit: "Credit card",
  savings: "Savings",
  ewallet: "E-wallet",
  stock: "Stock portfolio",
};

export const TRANSACTION_TYPES = ["income", "expense", "transfer"] as const;
