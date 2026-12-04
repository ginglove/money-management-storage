import { describe, expect, it } from "vitest";
import {
  registerSchema,
  transactionInputSchema,
  goalInputSchema,
  budgetInputSchema,
  holdingInputSchema,
  holdingUpdateSchema,
  loanInputSchema,
  loanPaymentInputSchema,
  loanProblem,
  loanUpdateSchema,
} from "./validation";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

describe("validation", () => {
  it("normalises and validates registration input", () => {
    const ok = registerSchema.safeParse({
      name: "  Giang ",
      email: " Me@Example.COM ",
      password: "longenough",
      currency: "USD",
      acceptPrivacy: true,
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.email).toBe("me@example.com");
      expect(ok.data.name).toBe("Giang");
    }
    expect(registerSchema.safeParse({ name: "x", email: "bad", password: "longenough", currency: "USD", acceptPrivacy: true }).success).toBe(false);
    expect(registerSchema.safeParse({ name: "x", email: "a@b.co", password: "short", currency: "USD", acceptPrivacy: true }).success).toBe(false);
    expect(registerSchema.safeParse({ name: "x", email: "a@b.co", password: "longenough", currency: "XXX", acceptPrivacy: true }).success).toBe(false);
  });

  it("refuses registration unless the privacy policy was accepted", () => {
    const base = { name: "x", email: "a@b.co", password: "longenough", currency: "USD" };
    expect(registerSchema.safeParse({ ...base, acceptPrivacy: false }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, acceptPrivacy: "true" }).success).toBe(false);
    expect(registerSchema.safeParse(base).success).toBe(false);
  });

  it("accepts only listed-style tickers and whole share counts", () => {
    expect(holdingInputSchema.safeParse({ symbol: " vnm ", quantity: 100, avgCost: 70_000 }).data?.symbol).toBe("VNM");
    expect(holdingInputSchema.safeParse({ symbol: "VNM'; DROP TABLE users;--", quantity: 1, avgCost: 1 }).success).toBe(false);
    expect(holdingInputSchema.safeParse({ symbol: "https://evil.example", quantity: 1, avgCost: 1 }).success).toBe(false);
    expect(holdingInputSchema.safeParse({ symbol: "VNM", quantity: 1.5, avgCost: 1 }).success).toBe(false);
    expect(holdingInputSchema.safeParse({ symbol: "VNM", quantity: 0, avgCost: 1 }).success).toBe(false);
    expect(holdingUpdateSchema.safeParse({}).success).toBe(false);
    expect(holdingUpdateSchema.safeParse({ quantity: 200 }).success).toBe(true);
  });

  it("requires positive whole amounts and real dates for transactions", () => {
    const base = { accountId: A, categoryId: null, note: "", occurredOn: "2026-05-01" };
    expect(transactionInputSchema.safeParse({ ...base, type: "expense", amount: 50000 }).success).toBe(true);
    expect(transactionInputSchema.safeParse({ ...base, type: "expense", amount: 0 }).success).toBe(false);
    expect(transactionInputSchema.safeParse({ ...base, type: "expense", amount: 12.5 }).success).toBe(false);
    expect(transactionInputSchema.safeParse({ ...base, type: "expense", amount: 100, occurredOn: "2026-02-30" }).success).toBe(false);
  });

  it("rejects transfers to the same account", () => {
    const same = transactionInputSchema.safeParse({ type: "transfer", amount: 100, note: "", occurredOn: "2026-05-01", accountId: A, toAccountId: A });
    expect(same.success).toBe(false);
    const diff = transactionInputSchema.safeParse({ type: "transfer", amount: 100, note: "", occurredOn: "2026-05-01", accountId: A, toAccountId: B });
    expect(diff.success).toBe(true);
  });

  it("rejects non-uuid ids (SQL and path injection surface)", () => {
    expect(budgetInputSchema.safeParse({ categoryId: "1 OR 1=1", amount: 100 }).success).toBe(false);
  });

  it("keeps saved amount within the goal target", () => {
    expect(goalInputSchema.safeParse({ name: "Trip", targetAmount: 1000, savedAmount: 1500, color: "#f5c25c" }).success).toBe(false);
    expect(goalInputSchema.safeParse({ name: "Trip", targetAmount: 1000, savedAmount: 500, color: "#f5c25c" }).success).toBe(true);
  });

  it("validates a loan and applies its defaults", () => {
    const ok = loanInputSchema.safeParse({ borrower: "  Minh ", amount: 1_000_000, lentOn: "2026-12-01", dueOn: "2026-12-20" });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.borrower).toBe("Minh");
      expect(ok.data.remindDaysBefore).toBe(3);
      expect(ok.data.contact).toBe("");
    }
    // No due date means an open-ended loan.
    const open = loanInputSchema.safeParse({ borrower: "Mai", amount: 1000, lentOn: "2026-12-01" });
    expect(open.success && open.data.dueOn).toBe(null);
  });

  it("rejects loans that make no sense", () => {
    const base = { borrower: "Minh", amount: 1_000_000, lentOn: "2026-12-10" };
    expect(loanInputSchema.safeParse({ ...base, borrower: "  " }).success).toBe(false);
    expect(loanInputSchema.safeParse({ ...base, amount: 0 }).success).toBe(false);
    expect(loanInputSchema.safeParse({ ...base, dueOn: "2026-12-09" }).success).toBe(false);
    expect(loanInputSchema.safeParse({ ...base, dueOn: "2026-02-30" }).success).toBe(false);
    expect(loanInputSchema.safeParse({ ...base, remindDaysBefore: 31 }).success).toBe(false);
    expect(loanInputSchema.safeParse({ ...base, remindDaysBefore: -1 }).success).toBe(false);
    expect(loanInputSchema.safeParse({ ...base, remindDaysBefore: 1.5 }).success).toBe(false);
  });

  it("validates a repayment", () => {
    expect(loanPaymentInputSchema.parse({ amount: 100, paidOn: "2026-12-04" }).accountId).toBe(null);
    expect(loanPaymentInputSchema.safeParse({ amount: 100, paidOn: "2026-12-04", accountId: A }).success).toBe(true);
    expect(loanPaymentInputSchema.safeParse({ amount: 0, paidOn: "2026-12-04" }).success).toBe(false);
    expect(loanPaymentInputSchema.safeParse({ amount: -5, paidOn: "2026-12-04" }).success).toBe(false);
    expect(loanPaymentInputSchema.safeParse({ amount: 1.5, paidOn: "2026-12-04" }).success).toBe(false);
    expect(loanPaymentInputSchema.safeParse({ amount: 100, paidOn: "2026-02-30" }).success).toBe(false);
    expect(loanPaymentInputSchema.safeParse({ amount: 100, paidOn: "2026-12-04", accountId: "x" }).success).toBe(false);
  });

  it("takes an optional wallet on a loan", () => {
    const base = { borrower: "Minh", amount: 1000, lentOn: "2026-12-01" };
    expect(loanInputSchema.safeParse(base).success && loanInputSchema.parse(base).accountId).toBe(null);
    expect(loanInputSchema.safeParse({ ...base, accountId: A }).success).toBe(true);
    expect(loanInputSchema.safeParse({ ...base, accountId: "1 OR 1=1" }).success).toBe(false);
    expect(loanUpdateSchema.safeParse({ accountId: null }).success).toBe(true);
  });

  it("checks loan rules across fields for updates, and allows clearing the due date", () => {
    expect(loanProblem({ amount: 100, repaidAmount: 150, lentOn: "2026-12-01", dueOn: null })?.path).toBe("repaidAmount");
    expect(loanProblem({ amount: 100, repaidAmount: 50, lentOn: "2026-12-05", dueOn: "2026-12-01" })?.path).toBe("dueOn");
    expect(loanProblem({ amount: 100, repaidAmount: 100, lentOn: "2026-12-01", dueOn: "2026-12-01" })).toBe(null);
    expect(loanUpdateSchema.safeParse({ dueOn: null }).success).toBe(true);
    // The repaid total is not settable: it only moves through payments.
    expect(loanUpdateSchema.parse({ repaidAmount: 5 })).toEqual({});
  });
});
