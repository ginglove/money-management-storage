import { describe, expect, it } from "vitest";
import { currencyDecimals, formatMoney, fromMinor, toMinor } from "./money";

describe("money", () => {
  it("uses 0 decimals for VND and JPY, 2 for USD", () => {
    expect(currencyDecimals("VND")).toBe(0);
    expect(currencyDecimals("JPY")).toBe(0);
    expect(currencyDecimals("USD")).toBe(2);
  });

  it("converts major units to integer minor units and back", () => {
    expect(toMinor(50000, "VND")).toBe(50000);
    expect(toMinor(12.5, "USD")).toBe(1250);
    expect(toMinor(0.1 + 0.2, "USD")).toBe(30); // float noise must not leak into stored amounts
    expect(fromMinor(1250, "USD")).toBe(12.5);
    expect(fromMinor(50000, "VND")).toBe(50000);
  });

  it("formats with the currency symbol", () => {
    expect(formatMoney(1250, "USD")).toContain("12.50");
    expect(formatMoney(1250000, "VND")).toMatch(/1\.250\.000|1,250,000/);
  });

  it("can show a sign for income/expense deltas", () => {
    expect(formatMoney(500, "USD", { signed: true })).toMatch(/^\+/);
    expect(formatMoney(-500, "USD", { signed: true })).toMatch(/^-|−/);
  });
});
