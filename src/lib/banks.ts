// Vietnamese banks and e-wallets recognised by account name. Accounts store only a
// free-text name, so a wallet called "VCB Savings" or "Vietcombank" both resolve here.
// Logos live in public/banks and were taken from each bank's own website.
// Banks without a logo file fall back to a monogram in the account's own colour.

export type BankInfo = {
  id: string;
  name: string;
  short: string;
  logo?: string;
  /** The logo is a square mark rather than a wordmark, so it can be drawn larger. */
  square?: boolean;
  pattern: RegExp;
};

export const BANKS: BankInfo[] = [
  { id: "vietcombank", name: "Vietcombank", short: "VCB", logo: "/banks/vietcombank.png", pattern: /vietcombank|\bvcb\b/i },
  { id: "vietinbank", name: "VietinBank", short: "CTG", logo: "/banks/vietinbank.svg", pattern: /vietinbank|viettin|\bctg\b/i },
  { id: "bidv", name: "BIDV", short: "BIDV", logo: "/banks/bidv.png", pattern: /\bbidv\b/i },
  { id: "techcombank", name: "Techcombank", short: "TCB", logo: "/banks/techcombank.svg", pattern: /techcombank|\btcb\b/i },
  { id: "acb", name: "ACB", short: "ACB", logo: "/banks/acb.svg", pattern: /\bacb\b/i },
  { id: "sacombank", name: "Sacombank", short: "STB", logo: "/banks/sacombank.svg", pattern: /sacombank|\bstb\b/i },
  { id: "tpbank", name: "TPBank", short: "TPB", logo: "/banks/tpbank.png", pattern: /tpbank|tp ?bank|\btpb\b/i },
  { id: "msb", name: "MSB", short: "MSB", logo: "/banks/msb.png", square: true, pattern: /\bmsb\b|maritime bank|hang hai|hàng hải/i },
  { id: "abbank", name: "ABBank", short: "ABB", logo: "/banks/abbank.png", pattern: /\babbank\b|\bab ?bank\b/i },
  { id: "vpbank", name: "VPBank", short: "VPB", pattern: /vpbank|\bvpb\b/i },
  { id: "mbbank", name: "MB Bank", short: "MB", pattern: /\bmb ?bank\b|\bmbbank\b|military bank/i },
  { id: "agribank", name: "Agribank", short: "AGR", pattern: /agribank|agri ?bank/i },
  { id: "zalopay", name: "ZaloPay", short: "ZLP", logo: "/banks/zalopay.svg", pattern: /zalopay/i },
  { id: "momo", name: "MoMo", short: "MoMo", logo: "/banks/momo.svg", pattern: /\bmomo\b/i },
];

export function findBank(accountName: string): BankInfo | null {
  return BANKS.find((bank) => bank.pattern.test(accountName)) ?? null;
}
