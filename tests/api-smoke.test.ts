/* eslint-disable @typescript-eslint/no-explicit-any -- loose JSON bodies in API checks */
/**
 * End-to-end API checks against a running server with a real database.
 *
 *   1. Set DATABASE_URL (Neon) and apply migrations: npm run db:migrate
 *   2. Start the app: npm run dev   (or npm run build && npm start)
 *   3. Run: TEST_BASE_URL=http://localhost:3000 npm test
 *
 * Skipped automatically when TEST_BASE_URL is not set, so `npm test` stays green offline.
 */
import { describe, expect, it } from "vitest";

const BASE = process.env.TEST_BASE_URL;

type Session = { cookie: string };

async function call<T = any>(
  path: string,
  options: { method?: string; body?: unknown; session?: Session } = {},
): Promise<{ status: number; data: T; headers: Headers; text: string }> {
  const res = await fetch(`${BASE}${path}`, {
    method: options.method ?? (options.body !== undefined ? "POST" : "GET"),
    headers: {
      ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(options.session ? { Cookie: options.session.cookie } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    redirect: "manual",
  });
  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }
  return { status: res.status, data, headers: res.headers, text };
}

function sessionFrom(headers: Headers): Session {
  const raw = headers.get("set-cookie") ?? "";
  const match = raw.match(/mm_session=([^;]+)/);
  if (!match) throw new Error("No session cookie returned");
  return { cookie: `mm_session=${match[1]}` };
}

const TODAY = new Date().toISOString().slice(0, 10);
const THIS_MONTH = TODAY.slice(0, 7);

describe.skipIf(!BASE)("API smoke test (real database)", () => {
  const email = `smoke-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  const password = "correct-horse-battery";
  let session: Session;
  let cashId: string;
  let bankId: string;
  let foodId: string;
  let txId: string;

  it("registers, seeds defaults and returns a session cookie", async () => {
    const res = await call("/api/auth/register", { body: { name: "Smoke", email, password, currency: "VND", acceptPrivacy: true } });
    expect(res.status).toBe(201);
    session = sessionFrom(res.headers);
    expect(res.data.user.email).toBe(email);
    expect(res.text).not.toContain(password);
  });

  it("rejects duplicate registration and wrong passwords", async () => {
    expect((await call("/api/auth/register", { body: { name: "Smoke", email, password, currency: "VND", acceptPrivacy: true } })).status).toBe(409);
    expect((await call("/api/auth/login", { body: { email, password: "wrong-password" } })).status).toBe(401);
  });

  it("seeds a cash wallet and default categories", async () => {
    const accounts = await call<{ accounts: any[] }>("/api/accounts", { session });
    expect(accounts.data.accounts).toHaveLength(1);
    cashId = accounts.data.accounts[0].id;

    const cats = await call<{ categories: any[] }>("/api/categories", { session });
    foodId = cats.data.categories.find((c) => c.name === "Food & Drink" && c.kind === "expense").id;
    expect(cats.data.categories.some((c) => c.kind === "income")).toBe(true);
  });

  it("books income, expense and transfer and keeps balances exact", async () => {
    const bank = await call("/api/accounts", {
      session,
      body: { name: "Bank", type: "bank", initialBalance: 1_000_000, color: "#1f5c4b", icon: "landmark" },
    });
    expect(bank.status).toBe(201);
    bankId = bank.data.account.id;

    expect((await call("/api/transactions", { session, body: { type: "income", amount: 5_000_000, note: "Salary", occurredOn: TODAY, accountId: bankId } })).status).toBe(201);
    const exp = await call("/api/transactions", { session, body: { type: "expense", amount: 150_000, note: "Lunch", occurredOn: TODAY, accountId: bankId, categoryId: foodId } });
    expect(exp.status).toBe(201);
    txId = exp.data.id;
    expect((await call("/api/transactions", { session, body: { type: "transfer", amount: 500_000, note: "ATM", occurredOn: TODAY, accountId: bankId, toAccountId: cashId } })).status).toBe(201);

    const accounts = await call<{ accounts: any[] }>("/api/accounts", { session });
    const bankBal = accounts.data.accounts.find((a) => a.id === bankId).balance;
    const cashBal = accounts.data.accounts.find((a) => a.id === cashId).balance;
    expect(bankBal).toBe(1_000_000 + 5_000_000 - 150_000 - 500_000);
    expect(cashBal).toBe(500_000);
  });

  it("refuses a transfer to the same account and a category of the wrong kind", async () => {
    const same = await call("/api/transactions", { session, body: { type: "transfer", amount: 1, note: "", occurredOn: TODAY, accountId: bankId, toAccountId: bankId } });
    expect(same.status).toBe(400);
    const wrongKind = await call("/api/transactions", { session, body: { type: "income", amount: 1, note: "", occurredOn: TODAY, accountId: bankId, categoryId: foodId } });
    expect(wrongKind.status).toBe(400);
  });

  it("updates and deletes a transaction it owns", async () => {
    expect((await call(`/api/transactions/${txId}`, { method: "PATCH", session, body: { amount: 200_000 } })).status).toBe(200);
    const list = await call<{ transactions: any[] }>(`/api/transactions?month=${THIS_MONTH}`, { session });
    expect(list.data.transactions.find((t) => t.id === txId).amount).toBe(200_000);
    expect((await call(`/api/transactions/${txId}`, { method: "DELETE", session })).status).toBe(200);
  });

  it("summarises the month on the dashboard", async () => {
    const dash = await call(`/api/dashboard?month=${THIS_MONTH}`, { session });
    expect(dash.status).toBe(200);
    expect(dash.data.totals.income).toBe(5_000_000);
    expect(dash.data.totals.expense).toBe(0); // the 150k lunch was replaced by a deleted row above
    expect(dash.data.totalBalance).toBe(1_000_000 + 5_000_000 - 500_000 + 500_000);
  });

  it("tracks budgets and savings goals", async () => {
    expect((await call("/api/budgets", { session, body: { categoryId: foodId, amount: 1_000_000 } })).status).toBe(201);
    const budgets = await call<{ budgets: any[] }>(`/api/budgets?month=${THIS_MONTH}`, { session });
    expect(budgets.data.budgets[0].amount).toBe(1_000_000);

    const goal = await call("/api/goals", { session, body: { name: "Trip", targetAmount: 2_000_000, savedAmount: 0, color: "#f5c25c" } });
    expect(goal.status).toBe(201);
    const over = await call(`/api/goals/${goal.data.goal.id}`, { method: "PATCH", session, body: { savedAmount: 3_000_000 } });
    expect(over.status).toBe(400);
    const ok = await call(`/api/goals/${goal.data.goal.id}`, { method: "PATCH", session, body: { savedAmount: 500_000 } });
    expect(ok.data.goal.savedAmount).toBe(500_000);
  });

  it("tracks loans, part payments and reminders data", async () => {
    const created = await call("/api/loans", { session, body: { borrower: "Minh", amount: 1_000_000, lentOn: TODAY, dueOn: TODAY, remindDaysBefore: 3 } });
    expect(created.status).toBe(201);
    const id = created.data.loan.id;
    expect(created.data.loan.repaidAmount).toBe(0);
    // The repaid total cannot be set directly: it only moves through payments.
    expect((await call(`/api/loans/${id}`, { method: "PATCH", session, body: { repaidAmount: 400_000 } })).status).toBe(400);
    // Repaying more than is owed is refused, a part payment is accepted.
    expect((await call(`/api/loans/${id}/payments`, { session, body: { amount: 2_000_000, paidOn: TODAY } })).status).toBe(400);
    const part = await call(`/api/loans/${id}/payments`, { session, body: { amount: 400_000, paidOn: TODAY } });
    expect(part.status).toBe(201);
    expect(part.data.loan.repaidAmount).toBe(400_000);
    expect(part.data.loan.payments).toHaveLength(1);
    // Shrinking the loan below what was already repaid is refused, using the stored row for the check.
    expect((await call(`/api/loans/${id}`, { method: "PATCH", session, body: { amount: 300_000 } })).status).toBe(400);
    // The due date can be cleared (open-ended loan).
    const cleared = await call(`/api/loans/${id}`, { method: "PATCH", session, body: { dueOn: null } });
    expect(cleared.data.loan.dueOn).toBe(null);
    expect((await call<{ loans: any[] }>("/api/loans", { session })).data.loans).toHaveLength(1);
    expect((await call(`/api/loans/${id}`, { method: "DELETE", session })).status).toBe(200);
  });

  it("records a Loan expense in the wallet and keeps it in step", async () => {
    const balance = async () => (await call<{ accounts: any[] }>("/api/accounts", { session })).data.accounts.find((a) => a.id === cashId).balance as number;
    const before = await balance();
    const loan = await call("/api/loans", { session, body: { borrower: "Lan", amount: 300_000, lentOn: TODAY, accountId: cashId } });
    expect(loan.status).toBe(201);
    expect(loan.data.loan.accountId).toBe(cashId);
    expect(await balance()).toBe(before - 300_000);
    const expense = (await call<{ transactions: any[] }>(`/api/transactions?month=${THIS_MONTH}&q=Loan%20to%20Lan`, { session })).data.transactions[0];
    expect(expense.categoryName).toBe("Loan");
    // Changing the amount changes the expense; taking it off the wallet returns the money.
    await call(`/api/loans/${loan.data.loan.id}`, { method: "PATCH", session, body: { amount: 500_000 } });
    expect(await balance()).toBe(before - 500_000);
    await call(`/api/loans/${loan.data.loan.id}`, { method: "PATCH", session, body: { accountId: null } });
    expect(await balance()).toBe(before);
    // A wallet that is not yours is refused.
    const bad = await call("/api/loans", { session, body: { borrower: "X", amount: 1000, lentOn: TODAY, accountId: "11111111-1111-4111-8111-111111111111" } });
    expect(bad.status).toBe(400);
    await call(`/api/loans/${loan.data.loan.id}`, { method: "DELETE", session });
  });

  it("records repayments as income and can undo them", async () => {
    const balance = async () => (await call<{ accounts: any[] }>("/api/accounts", { session })).data.accounts.find((a) => a.id === cashId).balance as number;
    const start = await balance();
    const loan = await call("/api/loans", { session, body: { borrower: "Thu", amount: 800_000, lentOn: TODAY, accountId: cashId } });
    const id = loan.data.loan.id;
    expect(await balance()).toBe(start - 800_000);

    const first = await call(`/api/loans/${id}/payments`, { session, body: { amount: 300_000, paidOn: TODAY, accountId: cashId } });
    expect(first.status).toBe(201);
    expect(await balance()).toBe(start - 500_000);
    const income = (await call<{ transactions: any[] }>(`/api/transactions?month=${THIS_MONTH}&q=Repayment%20from%20Thu`, { session })).data.transactions[0];
    expect(income.type).toBe("income");
    expect(income.categoryName).toBe("Loan repayment");

    // A payment not put in a wallet changes the loan but not any balance.
    const second = await call(`/api/loans/${id}/payments`, { session, body: { amount: 200_000, paidOn: TODAY } });
    expect(second.data.loan.repaidAmount).toBe(500_000);
    expect(await balance()).toBe(start - 500_000);
    // Not more than is still owed, and not before the loan was made.
    expect((await call(`/api/loans/${id}/payments`, { session, body: { amount: 400_000, paidOn: TODAY } })).status).toBe(400);
    expect((await call(`/api/loans/${id}/payments`, { session, body: { amount: 1000, paidOn: "2000-01-01" } })).status).toBe(400);

    // Undoing the wallet payment takes its income away again.
    const paymentId = first.data.loan.payments[0].id;
    const undone = await call(`/api/loans/${id}/payments/${paymentId}`, { method: "DELETE", session });
    expect(undone.data.loan.repaidAmount).toBe(200_000);
    expect(await balance()).toBe(start - 800_000);

    // Paying the rest settles the loan.
    const rest = await call(`/api/loans/${id}/payments`, { session, body: { amount: 600_000, paidOn: TODAY, accountId: cashId } });
    expect(rest.data.loan.repaidAmount).toBe(800_000);
    expect(await balance()).toBe(start - 200_000);
    await call(`/api/loans/${id}`, { method: "DELETE", session });
  });

  it("exports CSV with formula-injection protection", async () => {
    await call("/api/transactions", { session, body: { type: "expense", amount: 1000, note: "=HYPERLINK(\"x\")", occurredOn: TODAY, accountId: cashId, categoryId: foodId } });
    const res = await fetch(`${BASE}/api/reports/export?from=${THIS_MONTH}-01&to=${THIS_MONTH}-31`, { headers: { Cookie: session.cookie } });
    const csv = await res.text();
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(csv.split("\r\n")[0]).toBe("date,type,amount,currency,account,to_account,category,note");
    expect(csv).toContain("'=HYPERLINK");
  });

  it("isolates data between users", async () => {
    const other = await call("/api/auth/register", {
      body: { name: "Other", email: `other-${Date.now()}@example.com`, password, currency: "USD", acceptPrivacy: true },
    });
    const otherSession = sessionFrom(other.headers);
    const list = await call<{ transactions: any[] }>(`/api/transactions?month=${THIS_MONTH}`, { session: otherSession });
    expect(list.data.transactions).toHaveLength(0);
    // Another user's account id must not be usable.
    const hijack = await call("/api/transactions", { session: otherSession, body: { type: "expense", amount: 1, note: "", occurredOn: TODAY, accountId: cashId } });
    expect(hijack.status).toBe(400);
    // Loans are private too: another user sees none and cannot touch mine.
    const theirLoan = await call("/api/loans", { session, body: { borrower: "Private", amount: 1000, lentOn: TODAY } });
    expect((await call<{ loans: any[] }>("/api/loans", { session: otherSession })).data.loans).toHaveLength(0);
    expect((await call(`/api/loans/${theirLoan.data.loan.id}`, { method: "DELETE", session: otherSession })).status).toBe(404);
    const mine = await call(`/api/accounts/${cashId}`, { method: "PATCH", session: otherSession, body: { name: "Stolen" } });
    expect(mine.status).toBe(404);
  });

  it("logs out and invalidates the session", async () => {
    expect((await call("/api/auth/logout", { method: "POST", session })).status).toBe(200);
    expect((await call("/api/accounts", { session })).status).toBe(401);
  });
});
