// src/components/PiggyContributionModal.tsx
// The piggy contribution confirm popup — the RN counterpart of .pen U9BoS. A thin
// wrapper over the shared <ConfirmModal>: it fixes the piggy-specific copy
// (overline "PIGGY CONTRIBUTION", a quiet category line carrying the piggy's
// real trigger label, the "From your Expense bucket" context line)
// and supplies the GOAL PROGRESS middle as
// `children`. The amount is controlled in PAISE by the parent screen so this
// popup, the parent's confirm handler, and the live progress math all agree.
//
// GOAL PROGRESS (the .pen euPPH middle) is computed LIVE off the editable amount,
// the same useMemo pattern as PiggyAmountForm: newBalance = balance + amt,
// newPct = min(100, round(newBalance / goal * 100)) — so dragging the amount
// up/down moves the bar + the "₹balance → ₹newBalance" delta in real time.
//
// A contribution is a transfer OUT of Expense, so Confirm is blocked (with the reason under the amount) when Expense is ≤ 0 or the amount exceeds it (rule 9, F-55).
// Skip stays available; lowering the amount to within the balance re-enables Confirm because the reason recomputes from the live amount.

import { useMemo } from 'react';
import { Text, View } from 'react-native';

import { ordinal } from '@/core/date';
import { spacing, typography, useTheme } from '@/theme';
import { formatRupees } from '@/util/money';
import { transferBlockReason } from '@/util/transferGuard';

import { ConfirmModal } from './ConfirmModal';
import { ProgressBar } from './ProgressBar';

// Category-line label for the piggy's REAL contribution trigger — never an
// asserted "Goal piggy" when we know how the user actually contributes. Unknown/
// absent trigger keeps the generic fallback (never crash on a missing piggy row).
function triggerChipLabel(triggerType?: string | null, triggerDay?: number | null): string {
  switch (triggerType) {
    case 'after_income_split':
      return 'After salary';
    case 'specific_date':
      return triggerDay != null ? `Monthly · ${ordinal(triggerDay)}` : 'Monthly';
    case 'manual':
      return 'Manual';
    default:
      return 'Goal piggy';
  }
}

type PiggyContributionModalProps = {
  visible: boolean;
  onClose: () => void;
  /** Goal name shown bold under the overline. */
  name: string;
  /** The piggy's trigger type ('after_income_split' | 'specific_date' | 'manual') — drives the category line. */
  triggerType?: string | null;
  /** 1–31 when triggerType='specific_date'; renders "Monthly · 5th". */
  triggerDay?: number | null;
  /** Current CONFIRMED balance, paise (a pending row never counts here). */
  balancePaise: number;
  /** Goal target, paise (always > 0). */
  goalPaise: number;
  /** Live signed Expense balance, paise — the source the contribution leaves (drives the block). */
  expenseBalancePaise: number;
  /** Controlled contribution amount, paise — pre-filled with this cycle's amount. */
  amountPaise: number;
  onAmountChange: (paise: number) => void;
  /** Confirm → run the paired transfer for `amountPaise`. */
  onConfirm: () => void;
  /** Skip → mark this cycle's pending row skipped (no Expense touched). */
  onSkip: () => void;
};

export function PiggyContributionModal({
  visible,
  onClose,
  name,
  triggerType,
  triggerDay,
  balancePaise,
  goalPaise,
  expenseBalancePaise,
  amountPaise,
  onAmountChange,
  onConfirm,
  onSkip,
}: PiggyContributionModalProps) {
  const theme = useTheme();

  // Live projection off the editable amount — empty/0 leaves the bar at the
  // current balance. Percent caps at 100 to match the ring/bar clamp.
  const progress = useMemo(() => {
    const newBalance = balancePaise + Math.max(0, amountPaise);
    const newPct = Math.min(100, Math.round((newBalance / goalPaise) * 100));
    return { newBalance, newPct, value: newBalance / goalPaise };
  }, [balancePaise, amountPaise, goalPaise]);

  const block = transferBlockReason('Expense', amountPaise, expenseBalancePaise);

  return (
    <ConfirmModal
      visible={visible}
      onClose={onClose}
      overline="PIGGY CONTRIBUTION"
      name={name}
      categoryLine={triggerChipLabel(triggerType, triggerDay)}
      contextLine={{ text: 'From your Expense bucket' }}
      amountLabel="AMOUNT"
      amountHelper="Pre-filled from your planned contribution"
      amountPaise={amountPaise}
      onAmountChange={onAmountChange}
      confirmDisabled={amountPaise <= 0 || !!block}
      amountError={block?.message}
      onConfirm={onConfirm}
      onSkip={onSkip}
    >
      {/* GOAL PROGRESS middle (.pen euPPH) — label row, live bar, delta line. */}
      <View style={{ gap: spacing.s2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={[typography.overline, { color: theme.textSecondary }]}>GOAL PROGRESS</Text>
          <Text style={[typography.caption, { color: theme.textSecondary }]}>
            {`of ${formatRupees(goalPaise)} · ${progress.newPct}%`}
          </Text>
        </View>
        <ProgressBar value={progress.value} variant="normal" />
        <Text style={[typography.caption, { color: theme.accent, fontFamily: typography.label.fontFamily }]}>
          {`${formatRupees(balancePaise)} → ${formatRupees(progress.newBalance)}`}
        </Text>
      </View>
    </ConfirmModal>
  );
}
