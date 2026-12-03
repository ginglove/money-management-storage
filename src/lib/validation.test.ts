import { describe, expect, it } from "vitest";
import {
  registerSchema,
  transactionInputSchema,
  goalInputSchema,
  budgetInputSchema,
  holdingInputSchema,
  holdingUpdateSchema,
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
});
