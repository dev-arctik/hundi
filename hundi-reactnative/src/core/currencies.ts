// src/core/currencies.ts
// The currency options for Settings → Currency (PREFIX SWAP ONLY — Hundi changes
// the displayed symbol, never converts amounts). Mirrors the .pen uSPWu rows:
// code + display name + the symbol prepended by the money formatters + the
// Material Symbols Rounded glyph shown in each row's leading tile. `symbol` is
// what persists to app_settings.currency_symbol and drives setMoneyPrefix().

export type CurrencyOption = {
  /** ISO 4217 code shown as the row's supporting line (e.g. "INR"). */
  code: string;
  /** Display name (e.g. "Indian Rupee"). */
  name: string;
  /** The symbol prepended to every amount across the app. */
  symbol: string;
  /** Material Symbols Rounded ligature for the row's leading icon tile. */
  icon: string;
};

export const CURRENCIES: CurrencyOption[] = [
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', icon: 'currency_rupee' },
  { code: 'USD', name: 'US Dollar', symbol: '$', icon: 'attach_money' },
  { code: 'EUR', name: 'Euro', symbol: '€', icon: 'euro' },
  { code: 'GBP', name: 'British Pound', symbol: '£', icon: 'currency_pound' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', icon: 'currency_yen' },
  // No Material Symbol for the dirham, so a generic currency glyph (not
  // currency_exchange — that implies conversion, which Hundi never does).
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ', icon: 'universal_currency_alt' },
];

// Resolve the option for a stored symbol (falls back to the first / INR).
export function currencyForSymbol(symbol: string | undefined): CurrencyOption {
  return CURRENCIES.find((c) => c.symbol === symbol) ?? CURRENCIES[0];
}
