/**
 * Latest share prices from VNDirect's public market-data API.
 *
 * Server-side only. The host and path are fixed here: the browser never supplies a URL, and only
 * tickers that pass `tickerSchema` are requested. Results are cached in memory for a minute,
 * which keeps one open wallet from hitting VNDirect on every refresh. Failures are not cached.
 *
 * UNVERIFIED: the endpoint, query parameters, response shape and price unit below are taken from
 * the public `finfo-api` service as commonly used, and must be checked against a live response
 * before release (see the "Verify" note in the implementation summary).
 */

const QUOTE_ORIGIN = "https://finfo-api.vndirect.com.vn";
const QUOTE_PATH = "/v4/stock_prices";
const REQUEST_TIMEOUT_MS = 4_000;
const CACHE_TTL_MS = 60_000;
/** VNDirect quotes prices in thousands of dong (65.5 = 65,500 VND). Confirm against a live response. */
const PRICE_UNIT_VND = 1_000;

export type Quote = {
  /** Latest price per share in VND, or null when unavailable. */
  price: number | null;
  /** ISO time the price was fetched, or null when unavailable. */
  fetchedAt: string | null;
};

type CacheEntry = { quote: Quote; expiresAt: number };
const cache = new Map<string, CacheEntry>();

export function buildQuoteUrl(symbol: string): string {
  const url = new URL(QUOTE_PATH, QUOTE_ORIGIN);
  url.searchParams.set("q", `code:${symbol}`);
  url.searchParams.set("sort", "date:desc");
  url.searchParams.set("size", "1");
  url.searchParams.set("fields", "code,close,date");
  return url.toString();
}

/** Reads the latest close for `symbol` from a VNDirect body. Returns null for any unexpected shape. */
export function parseLatestPriceVnd(body: unknown, symbol: string): number | null {
  if (!body || typeof body !== "object") return null;
  const data = (body as { data?: unknown }).data;
  if (!Array.isArray(data)) return null;

  const record = data.find(
    (r): r is { code?: unknown; close?: unknown } => !!r && typeof r === "object" && (r as { code?: unknown }).code === symbol,
  );
  if (!record || typeof record.close !== "number" || !Number.isFinite(record.close) || record.close <= 0) return null;
  return Math.round(record.close * PRICE_UNIT_VND);
}

async function fetchQuote(symbol: string): Promise<Quote> {
  try {
    const res = await fetch(buildQuoteUrl(symbol), {
      headers: { Accept: "application/json" },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!res.ok) return { price: null, fetchedAt: null };
    const price = parseLatestPriceVnd(await res.json(), symbol);
    return { price, fetchedAt: price === null ? null : new Date().toISOString() };
  } catch {
    return { price: null, fetchedAt: null };
  }
}

/**
 * Returns the latest quote for each symbol. Symbols must already be validated tickers.
 * Failed lookups come back as `price: null` so the caller can show what is missing.
 */
export async function getLatestQuotes(symbols: string[]): Promise<Map<string, Quote>> {
  const unique = [...new Set(symbols)];
  const now = Date.now();
  const result = new Map<string, Quote>();
  const toFetch: string[] = [];

  for (const symbol of unique) {
    const hit = cache.get(symbol);
    if (hit && hit.expiresAt > now) result.set(symbol, hit.quote);
    else toFetch.push(symbol);
  }

  const fetched = await Promise.all(toFetch.map(async (symbol) => [symbol, await fetchQuote(symbol)] as const));
  for (const [symbol, quote] of fetched) {
    result.set(symbol, quote);
    if (quote.price !== null) cache.set(symbol, { quote, expiresAt: now + CACHE_TTL_MS });
  }
  return result;
}

/** Test hook: clears the in-memory cache. */
export function clearQuoteCache(): void {
  cache.clear();
}
