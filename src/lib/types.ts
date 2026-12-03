import type { TxRow } from "@/components/transaction-list";

export type AccountRow = {
  id: string;
  name: string;
  type: "cash" | "bank" | "credit" | "savings" | "ewallet" | "stock";
  color: string;
  icon: string;
  archived: boolean;
  initialBalance: number;
  balance: number;
};

export type CategoryRow = {
  id: string;
  name: string;
  kind: "income" | "expense";
  color: string;
  icon: string;
};

export type BudgetRow = {
  id: string;
  categoryId: string;
  amount: number;
  spent: number;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
};

export type GoalRow = {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate: string | null;
  color: string;
};

export type Totals = { income: number; expense: number; net: number; incomeCount: number; expenseCount: number };

export type CategoryTotal = {
  categoryId: string | null;
  name: string | null;
  color: string | null;
  icon: string | null;
  total: number;
  count: number;
};

export type DashboardData = {
  month: string;
  currency: string;
  totalBalance: number;
  accounts: AccountRow[];
  totals: Totals;
  trend: { month: string; income: number; expense: number }[];
  expenseByCategory: CategoryTotal[];
  budgets: BudgetRow[];
  recent: TxRow[];
  goals: GoalRow[];
};

export type { TxRow };
