// src/util/money.ts
// Money formatting helpers — the single source of truth for paise → currency
// display. All amounts in Hundi are stored as integer minor units (paise; ₹1 =
// 100 paise) per 02-data-model.md; the display layer divides by 100 and groups
// with the Indian number system (en-IN → ₹1,20,000). Extracted so screens stop
// re-declaring formatRupees inline.
//
// Currency is PREFIX SWAP ONLY (Settings → Currency): the leading symbol is a
// module-level value set once on app boot from app_settings.currency_symbol.
// Amounts are NEVER converted — only the symbol changes. Digit grouping and the
// k/L/Cr compact suffixes stay Indian regardless of symbol (no locale switch).

import { formatPaiseDigits } from '@/core/paise';

// Module-level display prefix — the configured currency SYMBOL (₹, $, €, …).
// Defaults to '₹' so formatting works before settings load. setMoneyPrefix() is
// called from the app shell on boot (and on change) from the settings live
// query, so every formatter below picks up the user's choice without any
// call-site churn across the ~30 files that import these helpers.
let prefix = '₹';

// Set the active currency symbol. Called from the app shell on boot / change.
export function setMoneyPrefix(symbol: string): void {
  if (symbol) prefix = symbol;
}

// Read the active currency symbol (e.g. for a bare prefix in a TextField).
export function getMoneyPrefix(): string {
  return prefix;
}

// Paise → "₹85,000" / "₹42,500.50" with Indian digit grouping. Paise show only when non-zero (no ".00" on whole amounts) and are never rounded away, so a hero always equals the stats it is derived from.
// The sign is dropped here; formatSignedRupees below adds it back.
export function formatRupees(paise: number): string {
  return `${prefix}${formatPaiseDigits(paise)}`;
}

// Signed variant for ledger amounts — prefixes a minus (real "−", not hyphen)
// for negative paise: −450 → "− ₹450", 1200 → "₹1,200".
export function formatSignedRupees(paise: number): string {
  return paise < 0 ? `− ${formatRupees(paise)}` : formatRupees(paise);
}

// Compact rupees for tight goal/summary lines (piggy cards): 12000000 paise →
// "₹1.2L", 4500000 → "₹45k", 50000 → "₹500". Uses the Indian short scale
// (k = thousand, L = lakh, Cr = crore) and drops a trailing ".0".
// Deliberately ROUNDED to whole rupees — an approximation by design, unlike formatRupees.
export function formatCompactRupees(paise: number): string {
  const rupees = Math.round(Math.abs(paise) / 100);
  const trim = (n: number) => (Number.isInteger(n) ? `${n}` : n.toFixed(1));
  if (rupees >= 10_000_000) return `${prefix}${trim(rupees / 10_000_000)}Cr`;
  if (rupees >= 100_000) return `${prefix}${trim(rupees / 100_000)}L`;
  if (rupees >= 1_000) return `${prefix}${trim(rupees / 1_000)}k`;
  return `${prefix}${rupees}`;
}
