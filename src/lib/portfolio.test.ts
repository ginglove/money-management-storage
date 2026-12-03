import { describe, expect, it } from "vitest";
import { totalAsset, valueHoldings } from "./portfolio";

describe("valueHoldings", () => {
  const holdings = [
    { id: "a", symbol: "VNM", quantity: 100, avgCost: 70_000 },
    { id: "b", symbol: "FPT", quantity: 50, avgCost: 90_000 },
  ];

  it("values priced holdings and totals cost basis", () => {
    const result = valueHoldings(
      holdings,
      new Map([
        ["VNM", 80_000],
        ["FPT", 100_000],
      ]),
    );
    expect(result.holdings[0]).toMatchObject({ marketValue: 8_000_000, costBasis: 7_000_000, gain: 1_000_000 });
    expect(result.holdings[1]).toMatchObject({ marketValue: 5_000_000, costBasis: 4_500_000, gain: 500_000 });
    expect(result.marketValue).toBe(13_000_000);
    expect(result.costBasis).toBe(11_500_000);
    expect(result.unpriced).toEqual([]);
  });

  it("leaves unpriced holdings out of the total and lists them", () => {
    const result = valueHoldings(holdings, new Map([["VNM", 80_000]]));
    expect(result.holdings[1]).toMatchObject({ price: null, marketValue: null, gain: null });
    expect(result.marketValue).toBe(8_000_000);
    expect(result.costBasis).toBe(11_500_000);
    expect(result.unpriced).toEqual(["FPT"]);
  });

  it("treats an explicit null quote the same as a missing one", () => {
    const result = valueHoldings(holdings, new Map([["VNM", null]]));
    expect(result.unpriced).toEqual(["VNM", "FPT"]);
    expect(result.marketValue).toBe(0);
  });

  it("returns zero totals for an empty portfolio", () => {
    expect(valueHoldings([], new Map())).toEqual({ holdings: [], marketValue: 0, costBasis: 0, unpriced: [] });
  });
});

describe("totalAsset", () => {
  it("adds cash to market value in VND", () => {
    expect(totalAsset(2_000_000, 13_000_000, "VND")).toBe(15_000_000);
  });

  it("is null when the wallet currency is not VND, because holdings are priced in VND", () => {
    expect(totalAsset(2_000, 13_000_000, "USD")).toBeNull();
  });
});
