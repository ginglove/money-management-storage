import {
  bigint,
  boolean,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Money amounts are stored as integers in the currency's minor unit
 * (e.g. VND: 1 = 1 dong, USD: 100 = $1.00). Always positive; the sign is
 * implied by `type` (income / expense / transfer).
 */

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  // Guest profiles have no email or password until they create an account.
  email: text("email").unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash"),
  isGuest: boolean("is_guest").notNull().default(false),
  currency: text("currency").notNull().default("VND"),
  // Which privacy policy version the user accepted at sign-up, and when. Null for guests
  // and for accounts created before consent was recorded.
  privacyPolicyVersion: text("privacy_policy_version"),
  privacyAcceptedAt: timestamp("privacy_accepted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    // SHA-256 of the random session token; the raw token only lives in the httpOnly cookie.
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const accounts = pgTable(
  "accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: text("type", { enum: ["cash", "bank", "credit", "savings", "ewallet", "stock"] })
      .notNull()
      .default("cash"),
    initialBalance: bigint("initial_balance", { mode: "number" }).notNull().default(0),
    color: text("color").notNull().default("#0f766e"),
    icon: text("icon").notNull().default("wallet"),
    archived: boolean("archived").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("accounts_user_idx").on(t.userId)],
);

/**
 * Shares held in a stock-type account. Prices are not stored: they are fetched live
 * from VNDirect when the wallet is viewed. Cost is in VND (the market currency).
 */
export const stockHoldings = pgTable(
  "stock_holdings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    symbol: text("symbol").notNull(),
    quantity: bigint("quantity", { mode: "number" }).notNull(),
    // Average purchase price per share, in VND.
    avgCost: bigint("avg_cost", { mode: "number" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("stock_holdings_account_symbol_uidx").on(t.accountId, t.symbol),
    index("stock_holdings_user_idx").on(t.userId),
  ],
);

/**
 * Latest closing price per ticker, shared by every user. Written by the price job
 * (scripts/update_stock_prices.py) after each market close; the wallet only reads it.
 */
export const stockPrices = pgTable("stock_prices", {
  symbol: text("symbol").primaryKey(),
  // Closing price per share in VND.
  priceVnd: bigint("price_vnd", { mode: "number" }).notNull(),
  // Trading day the closing price belongs to.
  priceDate: date("price_date", { mode: "string" }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    kind: text("kind", { enum: ["income", "expense"] }).notNull(),
    color: text("color").notNull().default("#64748b"),
    icon: text("icon").notNull().default("tag"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("categories_user_idx").on(t.userId, t.kind)],
);

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type", { enum: ["income", "expense", "transfer"] }).notNull(),
    // For income/expense: the account affected. For transfer: the source account.
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    // Transfer destination (transfers only).
    toAccountId: uuid("to_account_id").references(() => accounts.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    amount: bigint("amount", { mode: "number" }).notNull(),
    note: text("note").notNull().default(""),
    occurredOn: date("occurred_on", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("transactions_user_date_idx").on(t.userId, t.occurredOn),
    index("transactions_account_idx").on(t.accountId),
    index("transactions_category_idx").on(t.categoryId),
  ],
);

export const budgets = pgTable(
  "budgets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    // Monthly spending limit for the category (minor units).
    amount: bigint("amount", { mode: "number" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("budgets_user_category_uidx").on(t.userId, t.categoryId)],
);

export const goals = pgTable(
  "goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    targetAmount: bigint("target_amount", { mode: "number" }).notNull(),
    savedAmount: bigint("saved_amount", { mode: "number" }).notNull().default(0),
    targetDate: date("target_date", { mode: "string" }),
    color: text("color").notNull().default("#f59e0b"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("goals_user_idx").on(t.userId)],
);

/**
 * Money the user has lent to someone. Lending from a wallet records a "Loan" expense in it, which is what
 * moves the balance; repayments are tracked here only. The outstanding amount is `amount - repaidAmount`,
 * and the loan is settled when that reaches zero.
 */
export const loans = pgTable(
  "loans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // Who borrowed it, as the user knows them. Free text: there is no contacts table.
    borrower: text("borrower").notNull(),
    // Optional phone number or messenger handle, so the user can chase it up.
    contact: text("contact").notNull().default(""),
    amount: bigint("amount", { mode: "number" }).notNull(),
    repaidAmount: bigint("repaid_amount", { mode: "number" }).notNull().default(0),
    lentOn: date("lent_on", { mode: "string" }).notNull(),
    // When the borrower promised to pay it back. Null for an open-ended loan (no reminders).
    dueOn: date("due_on", { mode: "string" }),
    // How many days before the due date the reminder starts.
    remindDaysBefore: integer("remind_days_before").notNull().default(3),
    note: text("note").notNull().default(""),
    // The wallet the money came out of, and the "Loan" expense recorded in it when the loan was made.
    // Both are null for a loan that was not taken from a wallet. If the expense is deleted from the
    // transactions list, `transactionId` is cleared and the loan stays.
    accountId: uuid("account_id").references(() => accounts.id, { onDelete: "set null" }),
    transactionId: uuid("transaction_id").references(() => transactions.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("loans_user_due_idx").on(t.userId, t.dueOn)],
);

/**
 * One repayment of a loan. When it was paid into a wallet, `transactionId` is the income recorded there.
 * `loans.repaidAmount` is kept equal to the sum of these (loans from before this table may start higher).
 */
export const loanPayments = pgTable(
  "loan_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    loanId: uuid("loan_id")
      .notNull()
      .references(() => loans.id, { onDelete: "cascade" }),
    amount: bigint("amount", { mode: "number" }).notNull(),
    paidOn: date("paid_on", { mode: "string" }).notNull(),
    accountId: uuid("account_id").references(() => accounts.id, { onDelete: "set null" }),
    transactionId: uuid("transaction_id").references(() => transactions.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("loan_payments_loan_idx").on(t.loanId, t.paidOn)],
);

export const schema = {
  users,
  sessions,
  accounts,
  stockHoldings,
  stockPrices,
  categories,
  transactions,
  budgets,
  goals,
  loans,
  loanPayments,
};
