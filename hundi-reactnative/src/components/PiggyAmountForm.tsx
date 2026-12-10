// src/components/PiggyAmountForm.tsx
// Shared body for the two piggy money-movement screens — Top Up (design frame
// A5i6Fg) and Withdraw (Gs9Pq). Both screens are the identical skeleton:
// PiggyContextCard → amount TextField → "QUICK AMOUNTS" chip row(s) → a derived
// impact Banner → a bottom CTA. The only differences are copy, the quick-amount
// presets, the banner math, the validation rule, and the CTA variant — all driven
// by the `mode` prop and a small set of computed values passed up via onChange.
// Keeping the layout in ONE component (rather than two near-identical screens)
// is the DRYest mapping of the .pen's two-frames-one-shape design; the thin
// route files (topup.tsx / withdraw.tsx) own data fetching + the commit handler.

import { useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { spacing, typography, useTheme } from '@/theme';
import { formatRupees, formatSignedRupees, getMoneyPrefix } from '@/util/money';
import { MONEY_KEYBOARD, formatMoneyInput, paiseToMoneyInput, parseMoneyInput } from '@/util/moneyInput';
import { transferBlockReason } from '@/util/transferGuard';

import { Banner, type BannerVariant } from './Banner';
import { Button } from './Button';
import { Chip } from './Chip';
import { PiggyContextCard } from './PiggyContextCard';
import { TextField } from './TextField';

export type PiggyAmountMode = 'topup' | 'withdraw';

type PiggyAmountFormProps = {
  mode: PiggyAmountMode;
  /** Goal identity for the context card. */
  icon: string;
  name: string;
  /** Current derived balance, paise. */
  balancePaise: number;
  /** Goal target, paise (always > 0). */
  goalPaise: number;
  /** Scheduled monthly contribution, paise — null for manual piggies. Drives the
   *  Top Up prefill and the Withdraw goal-setback months clause. */
  monthlyAmountPaise: number | null;
  /** Σ confirmed Expense entries, paise — Top Up's "available now" + over-balance block. */
  expenseBalancePaise: number;
  /** Commit handler — called with the validated paise amount on CTA press. */
  onSubmit: (amountPaise: number) => void;
  /**
   * Fired (with true) the first time the amount changes after mount — the
   * route's discard-guard dirty signal (the Top Up monthly prefill doesn't
   * count as user input).
   */
  onDirtyChange?: (dirty: boolean) => void;
};

// Quick-amount presets per mode, in .pen row order. Top Up = one row (1k/2.5k/5k).
// Withdraw = two rows: fixed presets, then a single "All" chip (filled at runtime).
const TOPUP_PRESETS = [1000, 2500, 5000];
const WITHDRAW_PRESETS = [1000, 5000, 10000];

export function PiggyAmountForm({
  mode,
  icon,
  name,
  balancePaise,
  goalPaise,
  monthlyAmountPaise,
  expenseBalancePaise,
  onSubmit,
  onDirtyChange,
}: PiggyAmountFormProps) {
  const theme = useTheme();
  const isTopUp = mode === 'topup';

  // Amount field — prefilled with the monthly contribution on Top Up (a sensible
  // default for the common "fund this month" case); empty on Withdraw. Text is
  // Indian-grouped with up to 2 decimals ("2,500.50") — parseMoneyInput recovers exact paise.
  const [amountText, setAmountText] = useState(
    isTopUp && monthlyAmountPaise != null ? paiseToMoneyInput(monthlyAmountPaise) : '',
  );

  // Dirty signal — any amount change AFTER mount flags the route's discard
  // guard (the seeded prefill isn't user input).
  const mountedRef = useRef(false);
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    onDirtyChange?.(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amountText]);

  // Exact paise typed (0 when empty/invalid) for the math + commit.
  const amtPaise = parseMoneyInput(amountText) ?? 0;

  // Derived impact + validation — recomputed live as the user types (or taps a
  // quick chip). All paise. Empty/invalid field → amt = 0 (CTA disabled, banner
  // shows just the base availability line on Top Up).
  const impact = useMemo(() => {
    if (isTopUp) {
      // TOP UP: new balance grows; percent caps at 100 to match the ring clamp.
      const newBalance = balancePaise + amtPaise;
      const newPct = Math.min(100, Math.round((newBalance / goalPaise) * 100));
      // A top-up is a transfer OUT of Expense: blocked when Expense is ≤ 0 or the amount exceeds it (rule 9, F-55).
      const block = transferBlockReason('Expense', amtPaise, expenseBalancePaise);
      const available = formatSignedRupees(expenseBalancePaise); // Expense may already be negative

      // amt = 0 or a blocked amount → base line only (a projection for an amount that can't move would mislead); otherwise the after-top-up projection.
      const body =
        amtPaise <= 0 || block
          ? `${available} available now.`
          : `${available} available now. After this top-up: new balance ${formatRupees(newBalance)} · ${newPct}%.`;

      // Any block disables the CTA, and its reason shows ONCE, placed like TransferScreen: an empty/negative Expense is about the bucket (banner), too big an amount is about the field (field error).
      const bucketReason = block?.kind === 'nonPositive' ? block.message : undefined;

      return {
        // A bucket-level block flips the banner to WARN with the reason; otherwise it's the .pen K1n91 info banner (wallet icon + "Comes out of your Expense budget" title, A5i6Fg).
        bannerVariant: (bucketReason ? 'warn' : 'info') as BannerVariant,
        bannerIcon: (bucketReason ? undefined : 'account_balance_wallet') as string | undefined,
        // Same neutral title either way; the body carries the factual reason when the bucket blocks.
        bannerTitle: 'Comes out of your Expense budget',
        bannerBody: bucketReason ?? body,
        ctaEnabled: amtPaise > 0 && !block,
        error: block?.kind === 'exceeds' ? block.message : undefined,
      };
    }

    // WITHDRAW: bounded 0 < amt <= balance. New balance shrinks; percent is exact
    // (no clamp needed — withdrawing only lowers it).
    const tooMuch = amtPaise > balancePaise;
    const newBalance = balancePaise - amtPaise;
    const newPct = Math.round((newBalance / goalPaise) * 100);

    // Goal-setback months — ONLY when a monthly contribution is set (manual piggies
    // have no rate, so the clause is omitted). Extra whole-month payments the
    // withdrawal adds back: ceil(remaining-after / monthly) − ceil(remaining-now / monthly).
    let setbackClause = '.';
    if (monthlyAmountPaise != null && monthlyAmountPaise > 0 && !tooMuch) {
      const monthsAfter = Math.ceil((goalPaise - newBalance) / monthlyAmountPaise);
      const monthsNow = Math.ceil((goalPaise - balancePaise) / monthlyAmountPaise);
      const setback = Math.max(0, monthsAfter - monthsNow);
      if (setback > 0) setbackClause = ` — goal pushed back ~${setback} months.`;
    }

    return {
      // Withdraw is ALWAYS a warn (it sets the goal back), icon `schedule`.
      bannerVariant: 'warn' as BannerVariant,
      bannerIcon: 'schedule' as string | undefined,
      bannerTitle: 'This sets your goal back',
      bannerBody: tooMuch
        ? // When over-balance the projection is meaningless; the inline field error
          // carries the message, so keep the banner body generic.
          `${formatRupees(amtPaise)} returns to your Expense budget.`
        : `${formatRupees(amtPaise)} returns to your Expense budget. New balance ${formatRupees(newBalance)} · ${newPct}%${setbackClause}`,
      ctaEnabled: amtPaise > 0 && !tooMuch,
      // Only the upper bound ever errors (an empty/zero amount just keeps the CTA disabled), so the copy states that limit, worded like the Top Up block.
      error: tooMuch ? `Only ${formatRupees(balancePaise)} available in this piggy.` : undefined,
    };
  }, [isTopUp, amtPaise, balancePaise, goalPaise, monthlyAmountPaise, expenseBalancePaise]);

  // CTA label reflects the live amount ("Top up ₹5,000" / "Withdraw ₹2,000").
  const verb = isTopUp ? 'Top up' : 'Withdraw';
  const ctaLabel = amtPaise > 0 ? `${verb} ${formatRupees(amtPaise)}` : verb;

  // Quick-amount chip → sets the field from paise (grouped, matching what typing produces).
  const setAmount = (paise: number) => setAmountText(paiseToMoneyInput(paise));

  return (
    <View style={{ padding: spacing.s5, gap: spacing.s5 }}>
      {/* Context header — shared with the confirm popup; computes percent itself. */}
      <PiggyContextCard icon={icon} name={name} balancePaise={balancePaise} goalPaise={goalPaise} />

      {/* Amount field — numeric, ₹ prefix, mode-specific label + helper. */}
      <TextField
        label={isTopUp ? 'AMOUNT TO ADD' : 'AMOUNT TO WITHDRAW'}
        prefix={getMoneyPrefix()}
        placeholder="Enter amount"
        value={amountText}
        // Live Indian-comma grouping + up to 2 decimals — the user sees "80,000.50" as they type.
        onChangeText={(text) => setAmountText((prev) => formatMoneyInput(text, prev))}
        keyboardType={MONEY_KEYBOARD}
        helper={isTopUp ? 'Comes out of your Expense budget' : 'Goes back to your Expense budget'}
        error={impact.error}
      />

      {/* Quick amounts — overline + chip row(s). Top Up = one row; Withdraw adds a
          second row with a single "All · ₹balance" chip. */}
      <View style={{ gap: spacing.s2 }}>
        <Text style={[typography.overline, { color: theme.textSecondary }]}>QUICK AMOUNTS</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 }}>
          {(isTopUp ? TOPUP_PRESETS : WITHDRAW_PRESETS).map((rupees) => (
            <Chip
              key={rupees}
              label={formatRupees(rupees * 100)}
              selected={amtPaise === rupees * 100}
              onPress={() => setAmount(rupees * 100)}
            />
          ))}
        </View>
        {/* Withdraw-only second row: "All · ₹{balance}" → withdraws the full balance. */}
        {!isTopUp && balancePaise > 0 ? (
          <View style={{ flexDirection: 'row', gap: spacing.s2 }}>
            <Chip
              label={`All · ${formatRupees(balancePaise)}`}
              selected={amtPaise === balancePaise}
              // Exact balance (paise included) so a non-whole balance can still be withdrawn in full.
              onPress={() => setAmount(balancePaise)}
            />
          </View>
        ) : null}
      </View>

      {/* Impact banner — derived live from the typed amount (info/warn). */}
      <Banner
        variant={impact.bannerVariant}
        icon={impact.bannerIcon}
        title={impact.bannerTitle}
        body={impact.bannerBody}
      />

      {/* CTA — primary on Top Up, secondary on Withdraw; disabled until valid. */}
      <Button
        label={ctaLabel}
        variant={isTopUp ? 'primary' : 'secondary'}
        size="lg"
        disabled={!impact.ctaEnabled}
        onPress={() => onSubmit(amtPaise)}
      />
    </View>
  );
}
