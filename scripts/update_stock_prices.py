"""Save the latest closing price of every held ticker into Ledgerly's stock_prices table.

Personal use only: vnstock's licence covers personal, research and non-commercial use.

Setup (once):
    pip install vnstock "psycopg[binary]"

Run after each market close (about 11:35 for the morning session, 14:50 after the afternoon close):
    $env:DATABASE_URL = "postgresql://...your Neon URL..."
    python scripts/update_stock_prices.py

Check first without writing anything:
    python scripts/update_stock_prices.py --dry-run --symbols VNM,FPT

Exit code is 1 if any ticker failed, so a scheduler can flag it.
"""

from __future__ import annotations

import argparse
import datetime as dt
import os
import sys

# Share prices on HOSE, HNX and UPCoM are whole dong, so a value this small is almost certainly
# quoted in thousands of dong (65.5 = 65,500 VND). Confirm this on your first run with --dry-run.
THOUSAND_DONG_CUTOFF = 1_000

# How far back to look for the last trading day. Covers weekends and public holidays.
LOOKBACK_DAYS = 14


def fetch_last_close(symbol: str) -> tuple[int, str]:
    """Return (closing price in VND, trading day as YYYY-MM-DD) for the latest session."""
    # vnstock's API has changed between versions. Check this call against your installed version
    # (`pip show vnstock`) before relying on it.
    from vnstock import Vnstock

    end = dt.date.today()
    start = end - dt.timedelta(days=LOOKBACK_DAYS)
    stock = Vnstock().stock(symbol=symbol, source="VCI")
    frame = stock.quote.history(start=start.isoformat(), end=end.isoformat(), interval="1D")
    frame = frame.dropna(subset=["close"])
    if frame.empty:
        raise ValueError("no trading days returned")

    last = frame.iloc[-1]
    close = float(last["close"])
    if close < THOUSAND_DONG_CUTOFF:
        close *= 1000

    day = str(last["time"])[:10]
    return round(close), day


def held_symbols(database_url: str) -> list[str]:
    import psycopg

    with psycopg.connect(database_url) as conn:
        rows = conn.execute("SELECT DISTINCT symbol FROM stock_holdings ORDER BY symbol").fetchall()
    return [row[0] for row in rows]


def save_prices(database_url: str, prices: dict[str, tuple[int, str]]) -> None:
    import psycopg

    with psycopg.connect(database_url) as conn:
        for symbol, (price_vnd, day) in prices.items():
            conn.execute(
                """
                INSERT INTO stock_prices (symbol, price_vnd, price_date, updated_at)
                VALUES (%s, %s, %s, now())
                ON CONFLICT (symbol)
                DO UPDATE SET price_vnd = EXCLUDED.price_vnd,
                              price_date = EXCLUDED.price_date,
                              updated_at = now()
                """,
                (symbol, price_vnd, day),
            )
        conn.commit()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--symbols", help="Comma-separated tickers to fetch instead of reading stock_holdings")
    parser.add_argument("--dry-run", action="store_true", help="Print the prices without writing to the database")
    args = parser.parse_args()

    database_url = os.environ.get("DATABASE_URL")
    if not args.dry_run and not database_url:
        print("DATABASE_URL is not set.", file=sys.stderr)
        return 2

    if args.symbols:
        symbols = [s.strip().upper() for s in args.symbols.split(",") if s.strip()]
    else:
        if not database_url:
            print("DATABASE_URL is needed to read the held tickers, or pass --symbols.", file=sys.stderr)
            return 2
        symbols = held_symbols(database_url)

    if not symbols:
        print("No held tickers found. Nothing to update.")
        return 0

    prices: dict[str, tuple[int, str]] = {}
    failed: list[str] = []
    for symbol in symbols:
        try:
            price_vnd, day = fetch_last_close(symbol)
            prices[symbol] = (price_vnd, day)
            print(f"{symbol}: {price_vnd:,} VND on {day}")
        except Exception as err:  # keep going so one bad ticker does not block the rest
            failed.append(symbol)
            print(f"{symbol}: FAILED ({err})", file=sys.stderr)

    if args.dry_run:
        print("Dry run: nothing written.")
    elif prices:
        save_prices(database_url, prices)
        print(f"Saved {len(prices)} price(s) to stock_prices.")

    if failed:
        print(f"Failed: {', '.join(failed)}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
