/** Largest whole-number part the keypad accepts (1 trillion, far beyond any personal ledger). */
export const MAX_INTEGER_DIGITS = 12;

export type KeypadKey = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "." | "000" | "back";

/**
 * Pure keypad reducer for the amount field. Input is the typed text ("" or digits with an
 * optional single dot); output is the next text. Never produces a leading zero run,
 * never more than one dot, and never more decimals than the currency allows.
 */
export function applyKey(current: string, key: KeypadKey, decimals: number): string {
  if (key === "back") return current.slice(0, -1);

  if (key === ".") {
    if (decimals === 0 || current.includes(".")) return current;
    return (current === "" ? "0" : current) + ".";
  }

  const [intPart, decPart] = current.split(".");
  if (decPart !== undefined) {
    // Digits after the dot: respect the currency's decimal places.
    const room = decimals - decPart.length;
    if (room <= 0) return current;
    const add = key === "000" ? "00".slice(0, room) : key.slice(0, Math.min(room, key.length));
    return `${current}${add}`;
  }

  const normalisedInt = intPart === "0" ? "" : intPart;
  const next = `${normalisedInt}${key}`;
  if (next.replace(/^0+/, "").length > MAX_INTEGER_DIGITS) return current;
  return next === "" ? "0" : next;
}

/** Converts keypad text to a number, or null when the text is empty or not a valid amount. */
export function parseTyped(text: string): number | null {
  if (!/^\d*\.?\d*$/.test(text) || text === "" || text === ".") return null;
  const value = Number(text);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** Formats typed text with the currency's grouping and decimal separators, keeping trailing dots. */
export function formatTyped(text: string, locale: string): string {
  const parts = new Intl.NumberFormat(locale).formatToParts(1.5);
  const decimalSep = parts.find((p) => p.type === "decimal")?.value ?? ".";
  const [intPart, decPart] = text.split(".");
  const grouped = intPart === "" ? "0" : new Intl.NumberFormat(locale).format(Number(intPart));
  return decPart === undefined ? grouped : `${grouped}${decimalSep}${decPart}`;
}
