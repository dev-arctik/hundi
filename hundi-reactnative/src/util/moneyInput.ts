// src/util/moneyInput.ts
// Editable money fields: the one shared live formatter, parser and seed helper every amount TextField uses.
// Users type rupees with up to 2 decimals ("12,00,000.50"); the parser returns exact integer PAISE by splitting on the dot (no float maths), so "450.50" is 45,050 paise, never ₹45,050.
// Display-only formatting (formatRupees and friends) stays in util/money.ts.

import { formatPaiseDigits } from '@/core/paise';

// Keyboard every money field uses — decimal-pad is the Android pad that offers a dot (number-pad has none).
export const MONEY_KEYBOARD = 'decimal-pad' as const;

// Rupee digits allowed before the dot: 12 digits is ₹99,99,99,99,99,999 — far past any real amount, and 10^14 paise stays well inside Number.MAX_SAFE_INTEGER.
const MAX_RUPEE_DIGITS = 12;
// Paise have exactly two decimal places.
const PAISE_DIGITS = 2;

// Split a raw string into its integer and fraction digit runs; null when it carries more than one dot.
function splitMoney(text: string): { intDigits: string; fracDigits: string; hasDot: boolean } | null {
  const cleaned = text.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length > 2) return null;
  return { intDigits: parts[0], fracDigits: parts[1] ?? '', hasDot: parts.length === 2 };
}

// Indian comma grouping for a digit run ("1200000" → "12,00,000"); leading zeros collapse ("007" → "7").
function groupIntDigits(intDigits: string): string {
  return Number(intDigits).toLocaleString('en-IN');
}

// LIVE text for a money TextField's onChangeText. Pass the field's current text as `prev`: an edit that adds a second dot, a 3rd decimal or a 13th rupee digit returns `prev` unchanged, so the field simply won't take it.
// Keeps a trailing dot while typing ("450." stays), turns a leading dot into "0." and re-groups the integer part on every keystroke ("1200000.5" → "12,00,000.5").
export function formatMoneyInput(next: string, prev = ''): string {
  const split = splitMoney(next);
  if (!split) return prev;
  const { intDigits, fracDigits, hasDot } = split;
  if (fracDigits.length > PAISE_DIGITS) return prev;
  // Leading zeros don't count toward the cap, so "000…" can't block typing.
  if (intDigits.replace(/^0+/, '').length > MAX_RUPEE_DIGITS) return prev;
  if (!intDigits && !hasDot) return '';
  const grouped = intDigits ? groupIntDigits(intDigits) : '0';
  return hasDot ? `${grouped}.${fracDigits}` : grouped;
}

// Parse a money field's text ("12,00,000.50" / "₹450.5") into exact integer PAISE, or null when empty, invalid or not above zero.
// The fraction is padded/truncated to 2 digits as strings, then combined with integer maths, so no float rounding can creep in.
export function parseMoneyInput(text: string): number | null {
  const split = splitMoney(text);
  if (!split) return null;
  const { intDigits, fracDigits } = split;
  if (!intDigits && !fracDigits) return null;
  const rupees = Number(intDigits || '0');
  const paise = Number(fracDigits.padEnd(PAISE_DIGITS, '0').slice(0, PAISE_DIGITS));
  const total = rupees * 100 + paise;
  return total > 0 && Number.isSafeInteger(total) ? total : null;
}

// Seed a money field from stored paise so edit screens round-trip: 45050 → "450.50", 120000000 → "12,00,000" (no ".00" on whole amounts).
// Uses the magnitude — sign lives in the row kind, never in the field.
export function paiseToMoneyInput(paise: number): string {
  return formatPaiseDigits(paise);
}
