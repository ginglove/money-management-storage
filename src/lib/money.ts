export const SUPPORTED_CURRENCIES = ["VND", "USD", "EUR", "GBP", "JPY", "SGD", "AUD", "CAD"] as const;
export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

export function isCurrencyCode(value: string): value is CurrencyCode {
  return (SUPPORTED_CURRENCIES as readonly string[]).includes(value);
}

/** Number of minor-unit decimals for a currency (VND/JPY = 0, USD/EUR = 2, ...). */
export function currencyDecimals(currency: string): number {
  const digits = new Intl.NumberFormat("en-US", { style: "currency", currency }).resolvedOptions()
    .maximumFractionDigits;
  return digits ?? 2;
}

/** Converts a user-entered major-unit number (e.g. 12.5 USD) to integer minor units (1250). */
export function toMinor(major: number, currency: string): number {
  return Math.round(major * 10 ** currencyDecimals(currency));
}

/** Converts integer minor units (1250) back to a major-unit number (12.5). */
export function fromMinor(minor: number, currency: string): number {
  return minor / 10 ** currencyDecimals(currency);
}

const LOCALE_BY_CURRENCY: Record<string, string> = {
  VND: "vi-VN",
  USD: "en-US",
  EUR: "de-DE",
  GBP: "en-GB",
  JPY: "ja-JP",
  SGD: "en-SG",
  AUD: "en-AU",
  CAD: "en-CA",
};

export function formatMoney(
  minor: number,
  currency: string,
  options: { signed?: boolean; compact?: boolean } = {},
): string {
  // Compact notation uses English abbreviations (K, M, B): the Vietnamese "N" (nghìn)
  // reads like a typo in summary tiles.
  const locale = options.compact ? "en-US" : (LOCALE_BY_CURRENCY[currency] ?? "en-US");
  const formatter = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    notation: options.compact ? "compact" : "standard",
    signDisplay: options.signed ? "exceptZero" : "auto",
    maximumFractionDigits: options.compact ? 1 : currencyDecimals(currency),
  });
  return formatter.format(fromMinor(minor, currency));
}

/** Plain number formatting (no currency symbol), used for chart axes. */
export function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}
