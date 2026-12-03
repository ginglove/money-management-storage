import { and, asc, eq, inArray } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { accounts, stockHoldings, stockPrices } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, json, notFound, unauthorized, withApi } from "@/lib/http";
import { listAccountsWithBalance } from "@/lib/queries";
import { totalAsset, valueHoldings } from "@/lib/portfolio";
import { idSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Total for a stock wallet: cash in the wallet plus the market value of every holding, priced
 * from the latest closing prices in stock_prices (written by the price job after each close).
 */
export const GET = withApi<Ctx>(async (_req: NextRequest, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return apiError(400, "Invalid id");

  const db = getDb();
  const [account] = await db
    .select({ id: accounts.id, name: accounts.name, type: accounts.type })
    .from(accounts)
    .where(and(eq(accounts.id, id), eq(accounts.userId, user.id)))
    .limit(1);
  if (!account) return notFound("Account");
  if (account.type !== "stock") return apiError(400, "Only stock portfolio accounts have a valuation");

  const [holdings, wallet] = await Promise.all([
    db
      .select({
        id: stockHoldings.id,
        symbol: stockHoldings.symbol,
        quantity: stockHoldings.quantity,
        avgCost: stockHoldings.avgCost,
      })
      .from(stockHoldings)
      .where(and(eq(stockHoldings.accountId, id), eq(stockHoldings.userId, user.id)))
      .orderBy(asc(stockHoldings.symbol)),
    listAccountsWithBalance(user.id),
  ]);

  const symbols = [...new Set(holdings.map((h) => h.symbol))];
  const priceRows = symbols.length
    ? await db
        .select({ symbol: stockPrices.symbol, priceVnd: stockPrices.priceVnd, priceDate: stockPrices.priceDate })
        .from(stockPrices)
        .where(inArray(stockPrices.symbol, symbols))
    : [];
  const prices = new Map(priceRows.map((r) => [r.symbol, r.priceVnd]));
  const valuation = valueHoldings(holdings, prices);

  const cash = wallet.find((a) => a.id === id)?.balance ?? 0;
  // The oldest closing date among the held tickers, so a stale total is visible.
  const pricesAsOf = priceRows.map((r) => r.priceDate).sort()[0] ?? null;
  const mainCurrency = user.currency;

  return json({
    account: { id: account.id, name: account.name },
    currency: mainCurrency,
    cashBalance: cash,
    marketValue: valuation.marketValue,
    costBasis: valuation.costBasis,
    // Null when the wallet's currency is not VND: holdings are priced in VND, so no total is shown.
    totalAsset: totalAsset(cash, valuation.marketValue, mainCurrency),
    unpriced: valuation.unpriced,
    pricesAsOf,
    holdings: valuation.holdings,
  });
});
