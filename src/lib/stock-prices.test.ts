import { describe, expect, it } from "vitest";
import { buildQuoteUrl, parseLatestPriceVnd } from "./stock-prices";

describe("buildQuoteUrl", () => {
  it("always targets the fixed VNDirect host and puts the ticker only in the query", () => {
    const url = new URL(buildQuoteUrl("VNM"));
    expect(url.origin).toBe("https://finfo-api.vndirect.com.vn");
    expect(url.pathname).toBe("/v4/stock_prices");
    expect(url.searchParams.get("q")).toBe("code:VNM");
  });
});

describe("parseLatestPriceVnd", () => {
  it("converts the latest close into VND for the matching ticker", () => {
    const body = { data: [{ code: "VNM", close: 65.5, date: "2026-12-02" }] };
    expect(parseLatestPriceVnd(body, "VNM")).toBe(65_500);
  });

  it("ignores records for other tickers", () => {
    const body = { data: [{ code: "FPT", close: 100, date: "2026-12-02" }] };
    expect(parseLatestPriceVnd(body, "VNM")).toBeNull();
  });

  it.each([
    ["not an object", "oops"],
    ["missing data array", { items: [] }],
    ["empty data", { data: [] }],
    ["non-numeric close", { data: [{ code: "VNM", close: "65.5" }] }],
    ["zero close", { data: [{ code: "VNM", close: 0 }] }],
    ["negative close", { data: [{ code: "VNM", close: -1 }] }],
    ["null body", null],
  ])("returns null for %s", (_label, body) => {
    expect(parseLatestPriceVnd(body, "VNM")).toBeNull();
  });
});
