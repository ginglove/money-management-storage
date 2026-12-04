import bcrypt from "bcryptjs";
import { accounts, budgets, categories, goals, loanPayments, loans, stockPrices, transactions, users } from "@/db/schema";
import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from "@/lib/defaults";
import { addDays, monthOf, monthRange, shiftMonth, todayString } from "@/lib/dates";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import type { schema as S } from "@/db/schema";
import { DEMO_EMAIL, DEMO_PASSWORD } from "./database";

type Db = PgliteDatabase<typeof S>;
type TxInsert = typeof transactions.$inferInsert;

/** Small seeded PRNG so every demo start shows the same numbers. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function seedDemoData(db: Db): Promise<void> {
  const rng = mulberry32(20261203);
  const pick = (min: number, max: number) => Math.round((min + rng() * (max - min)) / 1000) * 1000;
  const chance = (p: number) => rng() < p;

  const [user] = await db
    .insert(users)
    .values({
      email: DEMO_EMAIL,
      name: "Alex Nguyen",
      passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      currency: "VND",
    })
    .returning({ id: users.id });
  const userId = user.id;

  const [cash, bank, visa, momo, savings] = await db
    .insert(accounts)
    .values([
      { userId, name: "Cash wallet", type: "cash", initialBalance: 1_200_000, color: "#0f766e", icon: "wallet" },
      { userId, name: "Vietcombank", type: "bank", initialBalance: 12_000_000, color: "#1f5c4b", icon: "landmark" },
      { userId, name: "Visa Platinum", type: "credit", initialBalance: -1_500_000, color: "#d2502f", icon: "credit-card" },
      { userId, name: "MoMo", type: "ewallet", initialBalance: 800_000, color: "#8e6cc2", icon: "smartphone" },
      { userId, name: "Savings", type: "savings", initialBalance: 40_000_000, color: "#e0a020", icon: "piggy-bank" },
    ])
    .returning({ id: accounts.id, name: accounts.name });
  const acc = { cash: cash.id, bank: bank.id, visa: visa.id, momo: momo.id, savings: savings.id };

  const cats = await db
    .insert(categories)
    .values([
      ...DEFAULT_EXPENSE_CATEGORIES.map((c) => ({ userId, kind: "expense" as const, ...c })),
      ...DEFAULT_INCOME_CATEGORIES.map((c) => ({ userId, kind: "income" as const, ...c })),
    ])
    .returning({ id: categories.id, name: categories.name });
  const cat = (name: string) => {
    const found = cats.find((c) => c.name === name);
    if (!found) throw new Error(`Demo seed: missing category ${name}`);
    return found.id;
  };

  // Six months of history, ending this month, never dated in the future.
  const today = todayString();
  const currentMonth = monthOf();
  const months = [5, 4, 3, 2, 1, 0].map((n) => shiftMonth(currentMonth, -n));
  const rows: TxInsert[] = [];

  // Days in the current month that are still in the future are folded back into the
  // elapsed days, so the current month always has activity without future dates.
  const todayDay = Number(today.slice(8));
  const dateFor = (month: string, day: number): string => {
    const lastDay = Number(monthRange(month).to.slice(8));
    const clamped = Math.min(day, lastDay);
    if (month === currentMonth && clamped > todayDay) {
      return `${month}-${String(1 + ((clamped - 1) % todayDay)).padStart(2, "0")}`;
    }
    return `${month}-${String(clamped).padStart(2, "0")}`;
  };
  const add = (
    month: string,
    day: number,
    row: Omit<TxInsert, "userId" | "occurredOn" | "note"> & { note: string; occurredOn?: string | null },
  ) => {
    const occurredOn = row.occurredOn ?? dateFor(month, day);
    rows.push({ ...row, userId, occurredOn });
  };

  months.forEach((month, index) => {
    add(month, 5, { type: "income", amount: 28_000_000, accountId: acc.bank, categoryId: cat("Salary"), note: "Monthly salary" });
    if (index % 2 === 1) {
      add(month, 18, { type: "income", amount: 4_000_000, accountId: acc.bank, categoryId: cat("Freelance"), note: "Logo design project" });
    }
    if (index === 4) {
      add(month, 22, { type: "income", amount: 6_000_000, accountId: acc.bank, categoryId: cat("Bonus"), note: "Q2 performance bonus" });
    }

    add(month, 3, { type: "expense", amount: 9_500_000, accountId: acc.bank, categoryId: cat("Home"), note: "Apartment rent" });
    add(month, 12, { type: "expense", amount: pick(350_000, 520_000), accountId: acc.bank, categoryId: cat("Bills & Utilities"), note: "Electricity" });
    add(month, 12, { type: "expense", amount: pick(120_000, 180_000), accountId: acc.bank, categoryId: cat("Bills & Utilities"), note: "Water" });
    add(month, 14, { type: "expense", amount: 250_000, accountId: acc.bank, categoryId: cat("Bills & Utilities"), note: "Internet" });
    add(month, 8, { type: "expense", amount: 260_000, accountId: acc.visa, categoryId: cat("Entertainment"), note: "Netflix" });

    for (let i = 0; i < 8; i++) {
      add(month, 2 + Math.floor(rng() * 25), {
        type: "expense",
        amount: pick(90_000, 420_000),
        accountId: chance(0.6) ? acc.visa : acc.cash,
        categoryId: cat("Food & Drink"),
        note: "Groceries",
      });
    }
    for (let i = 0; i < 6; i++) {
      add(month, 2 + Math.floor(rng() * 25), {
        type: "expense",
        amount: pick(60_000, 260_000),
        accountId: acc.visa,
        categoryId: cat("Food & Drink"),
        note: chance(0.5) ? "Coffee and lunch" : "Dinner out",
      });
    }
    for (let i = 0; i < 5; i++) {
      add(month, 2 + Math.floor(rng() * 25), {
        type: "expense",
        amount: pick(25_000, 160_000),
        accountId: chance(0.5) ? acc.momo : acc.cash,
        categoryId: cat("Transport"),
        note: chance(0.5) ? "Grab ride" : "Petrol",
      });
    }
    for (let i = 0; i < 2 + Math.floor(rng() * 2); i++) {
      add(month, 2 + Math.floor(rng() * 25), {
        type: "expense",
        amount: pick(300_000, 1_800_000),
        accountId: acc.visa,
        categoryId: cat("Shopping"),
        note: chance(0.5) ? "Online order" : "Clothes",
      });
    }
    if (chance(0.7)) {
      add(month, 2 + Math.floor(rng() * 25), { type: "expense", amount: pick(150_000, 320_000), accountId: acc.cash, categoryId: cat("Entertainment"), note: "Cinema" });
    }
    if (chance(0.5)) {
      add(month, 2 + Math.floor(rng() * 25), { type: "expense", amount: pick(150_000, 600_000), accountId: acc.bank, categoryId: cat("Health"), note: "Pharmacy and checkup" });
    }
    if (index % 2 === 0) {
      add(month, 15, { type: "expense", amount: 900_000, accountId: acc.bank, categoryId: cat("Education"), note: "Online course" });
    }
    if (index === 3) {
      add(month, 9, { type: "expense", amount: 2_400_000, accountId: acc.visa, categoryId: cat("Travel"), note: "Flight to Da Nang" });
      add(month, 9, { type: "expense", amount: 3_800_000, accountId: acc.visa, categoryId: cat("Travel"), note: "Hotel, 3 nights" });
    }

    // Money moving between your own accounts.
    add(month, 6, { type: "transfer", amount: 3_000_000, accountId: acc.bank, toAccountId: acc.savings, note: "Monthly savings" });
    add(month, 9, { type: "transfer", amount: 1_000_000, accountId: acc.bank, toAccountId: acc.cash, note: "ATM withdrawal" });
    add(month, 20, { type: "transfer", amount: 3_000_000, accountId: acc.bank, toAccountId: acc.visa, note: "Credit card payment" });
  });

  await db.insert(transactions).values(rows);

  // Sample closing prices so the stock wallet has data in demo mode. Not real market data.
  await db.insert(stockPrices).values([
    { symbol: "VNM", priceVnd: 72_500, priceDate: todayString() },
    { symbol: "FPT", priceVnd: 118_000, priceDate: todayString() },
  ]);

  await db.insert(budgets).values([
    { userId, categoryId: cat("Food & Drink"), amount: 4_000_000 },
    { userId, categoryId: cat("Shopping"), amount: 3_000_000 },
    { userId, categoryId: cat("Entertainment"), amount: 1_000_000 },
    { userId, categoryId: cat("Transport"), amount: 1_500_000 },
    { userId, categoryId: cat("Travel"), amount: 4_000_000 },
  ]);

  // Loans in every state a reminder cares about, dated relative to today so the demo always shows them.
  // One loan was taken from a wallet, so it has its "Loan" expense, as the app records it.
  const [linhExpense] = await db
    .insert(transactions)
    .values({ userId, type: "expense", accountId: acc.bank, categoryId: cat("Loan"), amount: 1_500_000, note: "Loan to Linh Pham", occurredOn: addDays(today, -14) })
    .returning({ id: transactions.id });

  const seededLoans = await db
    .insert(loans)
    .values([
    { userId, borrower: "Minh Tran", contact: "0901 234 567", amount: 5_000_000, repaidAmount: 2_000_000, lentOn: addDays(today, -40), dueOn: addDays(today, -3), remindDaysBefore: 3, note: "Rent deposit, said he would pay after payday" },
    { userId, borrower: "Linh Pham", contact: "Zalo: Linh P", amount: 1_500_000, repaidAmount: 0, lentOn: addDays(today, -14), dueOn: addDays(today, 2), remindDaysBefore: 3, note: "Concert tickets", accountId: acc.bank, transactionId: linhExpense.id },
    { userId, borrower: "Hung Le", contact: "", amount: 3_000_000, repaidAmount: 0, lentOn: addDays(today, -5), dueOn: addDays(today, 25), remindDaysBefore: 7, note: "" },
    { userId, borrower: "Mai Vo", contact: "", amount: 800_000, repaidAmount: 0, lentOn: addDays(today, -60), dueOn: null, remindDaysBefore: 3, note: "Whenever she can" },
    { userId, borrower: "Tuan Do", contact: "", amount: 2_000_000, repaidAmount: 2_000_000, lentOn: addDays(today, -90), dueOn: addDays(today, -30), remindDaysBefore: 3, note: "Paid back in full" },
  ])
    .returning({ id: loans.id, borrower: loans.borrower });

  // The repayments behind the repaid totals above (not paid into a wallet, so they touch no balance).
  const loanId = (borrower: string) => seededLoans.find((l) => l.borrower === borrower)!.id;
  await db.insert(loanPayments).values([
    { userId, loanId: loanId("Minh Tran"), amount: 2_000_000, paidOn: addDays(today, -20) },
    { userId, loanId: loanId("Tuan Do"), amount: 1_000_000, paidOn: addDays(today, -60) },
    { userId, loanId: loanId("Tuan Do"), amount: 1_000_000, paidOn: addDays(today, -35) },
  ]);


  await db.insert(goals).values([
    { userId, name: "Emergency fund", targetAmount: 100_000_000, savedAmount: 46_000_000, color: "#1f5c4b", targetDate: null },
    { userId, name: "Japan trip", targetAmount: 60_000_000, savedAmount: 18_500_000, color: "#4f76a8", targetDate: null },
    { userId, name: "New laptop", targetAmount: 35_000_000, savedAmount: 35_000_000, color: "#e0a020", targetDate: null },
  ]);
}
