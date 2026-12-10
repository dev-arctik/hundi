// src/core/paise.ts
// Pure paise → digit-string rendering shared by money fields (util/moneyInput), display (util/money) and stored descriptions (db/repository).
// No currency symbol and no UI state, so the repo layer can use it too: one rule for "how an amount's digits look" everywhere.

// Integer paise → Indian-grouped rupee digits with paise only when non-zero: 4250050 → "42,500.50", 120000 → "1,200".
// Uses the magnitude (callers own the sign) and integer maths (floor + modulo), so nothing is ever rounded away.
export function formatPaiseDigits(paise: number): string {
  const abs = Math.round(Math.abs(paise)); // guard: paise are integers, but a stray fraction must not leak into the string
  const rupees = Math.floor(abs / 100);
  const fraction = abs % 100;
  const paisePart = fraction ? `.${String(fraction).padStart(2, '0')}` : '';
  return `${rupees.toLocaleString('en-IN')}${paisePart}`;
}
