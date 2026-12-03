/**
 * Pure valuation of a stock portfolio. Prices are VND per share; quantities are whole shares.
 * A holding without a live price is left out of the market value and listed in `unpriced`,
 * so the total never pretends to be complete when it is not.
 */

export type HoldingInput = {
  id: string;
  symbol: string;
  quantity: number;
  /** Average purchase price per share, VND. */
  avgCost: number;
};

export type ValuedHolding = HoldingInput & {
  /** Latest price per share, VND, or null when no quote is available. */
  price: number | null;
  /** quantity × price, VND, or null when unpriced. */
  marketValue: number | null;
  /** quantity × avgCost, VND. */
  costBasis: number;
  /** marketValue − costBasis, VND, or null when unpriced. */
  gain: number | null;
};

export type PortfolioValuation = {
  holdings: ValuedHolding[];
  /** Sum of market values for priced holdings, VND. */
  marketValue: number;
  /** Sum of cost basis for every holding, VND. */
  costBasis: number;
  /** Tickers excluded from marketValue because no price was available. */
  unpriced: string[];
};

export function valueHoldings(holdings: HoldingInput[], prices: ReadonlyMap<string, number | null>): PortfolioValuation {
  const rows: ValuedHolding[] = holdings.map((h) => {
    const price = prices.get(h.symbol) ?? null;
    const costBasis = h.quantity * h.avgCost;
    const marketValue = price === null ? null : Math.round(h.quantity * price);
    return {
      ...h,
      price,
      marketValue,
      costBasis,
      gain: marketValue === null ? null : marketValue - costBasis,
    };
  });

  return {
    holdings: rows,
    marketValue: rows.reduce((sum, r) => sum + (r.marketValue ?? 0), 0),
    costBasis: rows.reduce((sum, r) => sum + r.costBasis, 0),
    unpriced: rows.filter((r) => r.price === null).map((r) => r.symbol),
  };
}

/**
 * Total asset = cash in the wallet + market value of shares. Holdings are priced in VND, so the
 * total is only meaningful when the wallet's main currency is VND; otherwise it is null.
 */
export function totalAsset(cashBalance: number, marketValue: number, mainCurrency: string): number | null {
  return mainCurrency === "VND" ? cashBalance + marketValue : null;
}
