import { and, asc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { accounts, stockHoldings } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, json, notFound, unauthorized, withApi } from "@/lib/http";
import { listAccountsWithBalance } from "@/lib/queries";
import { totalAsset, valueHoldings } from "@/lib/portfolio";
import { getLatestQuotes } from "@/lib/stock-prices";
import { idSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Live total for a stock wallet: cash in the wallet plus the market value of every holding.
 * Prices are fetched on the server, so the browser never talks to VNDirect directly.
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

  const quotes = await getLatestQuotes(holdings.map((h) => h.symbol));
  const prices = new Map([...quotes].map(([symbol, quote]) => [symbol, quote.price]));
  const valuation = valueHoldings(holdings, prices);

  const cash = wallet.find((a) => a.id === id)?.balance ?? 0;
  const quotedAt = [...quotes.values()].map((q) => q.fetchedAt).filter((t): t is string => t !== null).sort().at(-1) ?? null;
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
    quotedAt,
    holdings: valuation.holdings,
  });
});
