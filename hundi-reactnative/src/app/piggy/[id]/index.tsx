// src/app/piggy/[id]/index.tsx
// Piggy Bank — Detail screen (11-piggy-bank.md, design frames grXNu + its
// action-needed state E5FOS + its goal-reached state Izpyz). ONE data-driven
// screen across all three: usePiggyDetail(id) resolves a `state` of
// active | actionNeeded | goalReached (goalReached wins the hero).
// Real pending rows light an amber badge + a "NEEDS CONFIRMATION" section (the section stays visible on goal-reached so leftovers can be confirmed/skipped).
// goalReached swaps the hero badge,
// ring center, caption, the "GOAL REACHED IN" value, the action row (single
// Redeem) and the final timeline row to an emerald celebration treatment.
// Built live (balance/percent/history/pending re-emit after Top Up / Withdraw /
// Delete). Layout: the shared PiggyDetailAppBar (back · title · edit · delete),
// a centered ring hero, a detail list, the action row, the conditional
// needs-confirmation section (its rows open the PiggyContributionModal — Confirm
// runs the paired transfer, Skip dismisses), and the deposit history. usePiggyDetail
// also materializes due custom-date contributions into the pending queue on mount.
// Top Up / Withdraw / Edit /
// Redeem are TODO route pushes (built later) that don't resolve yet. Delete returns
// any balance to Expense (deletePiggyBank) then pops to the list.

import { useState } from 'react';

import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { DetailRow } from '@/components/DetailRow';
import { Divider } from '@/components/Divider';
import { ListItem } from '@/components/ListItem';
import { PiggyContributionModal } from '@/components/PiggyContributionModal';
import { PiggyDetailAppBar } from '@/components/PiggyDetailAppBar';
import { ProgressRing } from '@/components/ProgressBar';
import { confirmRecurringEntry, deletePiggyBank, skipRecurringEntry } from '@/db';
import type { BucketEntry, PiggyBank } from '@/db';
import { useBucketBalance } from '@/state/useBucketBalance';
import { usePiggyDetail } from '@/state/usePiggyDetail';
import { spacing, typography, useTheme } from '@/theme';
import { formatCompactRupees, formatRupees } from '@/util/money';

// "Mon YYYY" from an ISO date (hero caption, list rows). Empty for bad/missing.
function monthYear(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

// Whole calendar months from `from` to `to` (≥ 0). Used for the goal-reached
// "funded over N months" derivation: N = months from created_at to the most-recent
// confirmed entry. Returns null if either date is bad/missing.
function monthsBetween(from: string | null | undefined, to: string | null | undefined): number | null {
  if (!from || !to) return null;
  const a = new Date(from);
  const b = new Date(to);
  if (isNaN(a.getTime()) || isNaN(b.getTime())) return null;
  const months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  return Math.max(0, months);
}

// Human label for the piggy's contribution trigger. NOTE: uses our renamed
// "After salary split" (the .pen's old "Direct cut after salary" wording is
// intentionally replaced — see create.tsx TRIGGERS). FLAG noted in the report.
function triggerLabel(p: PiggyBank): string {
  switch (p.triggerType) {
    case 'after_income_split':
      return 'After salary split';
    case 'specific_date':
      return p.triggerDay != null ? `Custom date · ${p.triggerDay}` : 'Custom date';
    default:
      return 'Manual';
  }
}

export default function PiggyDetailScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  // Route param is a string; coerce to the numeric piggy id.
  const params = useLocalSearchParams<{ id: string }>();
  const id = Number(params.id);

  const { piggy, history, pending, balance, percent, isGoalReached } = usePiggyDetail(id);
  // Live Expense balance — a contribution leaves Expense, so the popup blocks Confirm when it can't cover it (F-55).
  const expenseBalance = useBucketBalance('expense');

  // Delete-confirmation dialog — local UI state only.
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Contribution confirm popup (.pen U9BoS) — the pending row being confirmed and
  // its editable amount (seeded from the row's amountPaise; the row is a positive
  // piggy-side placeholder, so its amount is the pre-fill). null = popup closed.
  const [confirmEntry, setConfirmEntry] = useState<BucketEntry | null>(null);
  const [editedAmountPaise, setEditedAmountPaise] = useState(0);

  // The piggy may be null briefly (loading) or after deletion (router.back races
  // the live query). Render nothing rather than crash on a null piggy.
  if (!piggy) {
    return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  }

  // "Action needed" is derived from the REAL pending rows (F-06), never the vestigial piggy_banks.action_required column.
  // goalReached wins the hero badge, but the NEEDS CONFIRMATION section below still renders on a goal-reached piggy.
  // Pendings spawned before the goal was hit must stay confirmable or skippable, or they'd be stranded with no way to resolve them.
  const hasPending = pending.length > 0;
  const isAction = hasPending && !isGoalReached;
  const hasMonthly = piggy.monthlyAmountPaise != null && piggy.monthlyAmountPaise > 0;

  // ETA: whole months to reach the goal at the monthly contribution rate. Only
  // meaningful when a monthly contribution is set (manual piggies have none).
  const monthsToGoal =
    hasMonthly && piggy.monthlyAmountPaise
      ? Math.max(0, Math.ceil((piggy.goalAmountPaise - balance) / piggy.monthlyAmountPaise))
      : null;

  // Goal-reached derivations (FLAG): there is no stored "reached date" — status
  // stays 'active' until Redeem — so we derive it from the deposit history.
  //  • reachedEntry = the most-recent confirmed entry (history is newest-first).
  //  • reachedMonth = that entry's month ("Oct 2026").
  //  • monthsFunded = whole months from created_at to that entry.
  // If there are no confirmed entries (edge), the caption falls back to plain
  // "Goal reached" and the GOAL REACHED IN row is hidden.
  const reachedEntry = history[0] ?? null;
  const reachedMonth = reachedEntry ? monthYear(reachedEntry.date) : '';
  const monthsFunded = reachedEntry ? monthsBetween(piggy.createdAt, reachedEntry.date) : null;

  const confirmDelete = () => {
    deletePiggyBank(id);
    setDeleteOpen(false);
    router.back(); // pop to the list — the active stream drops this piggy
  };

  // Open the contribution popup for a pending row, seeding the editable amount
  // with that row's placeholder amount (the template's expected contribution).
  const openContribution = (entry: BucketEntry) => {
    setEditedAmountPaise(entry.amountPaise);
    setConfirmEntry(entry);
  };

  // Confirm → run the paired ±transfer for the (possibly edited) amount; the live
  // queries re-emit (ring/percent/history update, pending row drops). Then close.
  const confirmContribution = () => {
    if (!confirmEntry) return;
    confirmRecurringEntry(confirmEntry.id, { amountPaise: editedAmountPaise });
    setConfirmEntry(null);
  };

  // Skip → mark the pending row skipped (Expense untouched); the pending query
  // drops it. Then close.
  const skipContribution = () => {
    if (!confirmEntry) return;
    skipRecurringEntry(confirmEntry.id);
    setConfirmEntry(null);
  };

  // Delete dialog body depends on whether there's a balance to return to Expense.
  const deleteBody =
    balance > 0
      ? `This piggy has ${formatRupees(balance)}. Deleting returns the balance to your Expense bucket. Unlike Redeem, this won't be archived — it's gone for good.`
      : 'Deleting this empty piggy removes it permanently. No balance to return.';

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      {/* App bar (.pen C4gGYG) — shared raised pill: back · title · edit · delete. */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <PiggyDetailAppBar
          title="Piggy Bank"
          onBack={() => router.back()}
          onEdit={() => router.push(`/piggy/${id}/edit`)} // TODO: Edit screen ZewoL next
          onDelete={() => setDeleteOpen(true)}
        />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.s5, paddingBottom: 120 + insets.bottom, gap: spacing.s5 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero — name, optional action badge, the ring, started-caption. */}
        <View style={{ alignItems: 'center', gap: spacing.s2, alignSelf: 'stretch' }}>
          <Text style={[typography.h1, { color: theme.textPrimary, textAlign: 'center' }]}>
            {piggy.name}
          </Text>

          {/* Hero badge (.pen JYRRP). goalReached → emerald "Goal reached";
              actionNeeded → amber "Action required (N)". Mutually exclusive. */}
          {isGoalReached ? (
            <Badge text="Goal reached" tone="emerald" dot />
          ) : isAction ? (
            <Badge text={`Action required (${pending.length})`} tone="amber" dot />
          ) : null}

          {/* Ring hero — kit ProgressRing at the 240px hero size. value is 0–1
              (percent is 0–100); goal variant tints emerald once reached. The
              3-line center (label / percent / sublabel) is caller-owned and goes
              emerald on goal-reached. */}
          <ProgressRing
            value={percent / 100}
            variant={isGoalReached ? 'goal' : 'normal'}
            size={240}
          >
            <Text style={[typography.overline, { color: isGoalReached ? theme.emerald : theme.textSecondary }]}>
              {isGoalReached ? 'GOAL REACHED' : 'GOAL'}
            </Text>
            <Text style={[typography.number, { color: isGoalReached ? theme.emerald : theme.accent }]}>
              {percent}%
            </Text>
            <Text style={[typography.caption, { color: isGoalReached ? theme.emerald : theme.textSecondary }]}>
              {`${formatCompactRupees(balance)} of ${formatCompactRupees(piggy.goalAmountPaise)}`}
            </Text>
          </ProgressRing>

          {/* Caption (.pen fX2Ak). goalReached → "Goal reached · {Mon} · funded
              over {N} months" (derived); no entries → plain "Goal reached". */}
          <Text style={[typography.caption, { color: theme.textSecondary, textAlign: 'center' }]}>
            {isGoalReached
              ? reachedEntry && monthsFunded != null
                ? `Goal reached · ${reachedMonth} · funded over ${monthsFunded} months`
                : 'Goal reached'
              : `Goal piggy · started ${monthYear(piggy.createdAt)}`}
          </Text>
        </View>

        <Divider />

        {/* Detail list — label / value rows. Monthly + ETA only when scheduled;
            manual piggies show just the trigger row (intended — flagged). */}
        <View style={{ gap: spacing.s4, alignSelf: 'stretch' }}>
          {hasMonthly && piggy.monthlyAmountPaise ? (
            <DetailRow
              label="MONTHLY CONTRIBUTION"
              value={formatCompactRupees(piggy.monthlyAmountPaise)}
            />
          ) : null}

          {/* GOAL REACHED IN — reached → actual months funded ("N months");
              otherwise the "~N months" ETA (only when a monthly rate exists). */}
          {isGoalReached && monthsFunded != null ? (
            <DetailRow label="GOAL REACHED IN" value={`${monthsFunded} months`} />
          ) : monthsToGoal != null && !isGoalReached ? (
            <DetailRow label="GOAL REACHED IN" value={`~${monthsToGoal} months`} />
          ) : null}

          <DetailRow label="HOW YOU CONTRIBUTE" value={triggerLabel(piggy)} />
        </View>

        {/* Action row (.pen M5LnH). goalReached → a single full-width Redeem;
            otherwise Top up PRIMARY + Withdraw secondary (emphasis differs from
            the list card, where Top up is secondary). All TODO route pushes. */}
        {isGoalReached ? (
          <View style={{ alignSelf: 'stretch' }}>
            <Button
              label="Redeem"
              variant="primary"
              size="md"
              onPress={() => router.push(`/piggy/${id}/redeem`)} // TODO: Redeem celebration screen (kdyr8) built later
            />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: spacing.s2, alignSelf: 'stretch' }}>
            <View style={{ flex: 1 }}>
              <Button
                label="Top up"
                variant="primary"
                size="md"
                onPress={() => router.push(`/piggy/${id}/topup`)} // TODO: Top Up screen (built next)
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label="Withdraw"
                variant="secondary"
                size="md"
                onPress={() => router.push(`/piggy/${id}/withdraw`)} // TODO: Withdraw screen (built next)
              />
            </View>
          </View>
        )}

        {/* NEEDS CONFIRMATION (.pen Y48V1) — whenever pending entries exist, including on a goal-reached piggy (leftover pendings must stay resolvable). */}
        {hasPending ? (
          <View style={{ gap: spacing.s3, alignSelf: 'stretch' }}>
            <Text style={[typography.overline, { color: theme.amber }]}>NEEDS CONFIRMATION</Text>
            {pending.map((entry) => (
              <ListItem
                key={entry.id}
                variant="actionNeeded"
                icon="priority_high"
                headline={entry.description ?? 'Monthly contribution'}
                supporting={`${monthYear(entry.date)} · Tap to confirm`}
                trailing={formatRupees(entry.amountPaise)}
                onPress={() => openContribution(entry)}
              />
            ))}
          </View>
        ) : null}

        {/* DEPOSIT HISTORY — confirmed entries, or a muted empty line. */}
        <View style={{ gap: spacing.s3, alignSelf: 'stretch' }}>
          <Text style={[typography.overline, { color: theme.textSecondary }]}>DEPOSIT HISTORY</Text>
          {history.length > 0 ? (
            history.map((entry, i) => {
              // On goal-reached, ONLY the most-recent confirmed row (i === 0) is
              // the celebratory "Final contribution" in emerald; all earlier rows
              // keep their normal accent + calendar_month/savings icon.
              const isFinal = isGoalReached && i === 0;
              return (
                <ListItem
                  key={entry.id}
                  // calendar_month = a recurring monthly contribution; savings = the
                  // initial / one-off deposit. Recurring entries carry isRecurring.
                  icon={isFinal ? 'celebration' : entry.isRecurring ? 'calendar_month' : 'savings'}
                  iconColor={isFinal ? theme.emerald : theme.accent}
                  headline={isFinal ? 'Final contribution · goal reached' : entry.description ?? 'Contribution'}
                  supporting={monthYear(entry.date)}
                  trailing={`+ ${formatRupees(entry.amountPaise)}`}
                  trailingColor={isFinal ? theme.emerald : theme.accent}
                />
              );
            })
          ) : (
            <Text style={[typography.body, { color: theme.textMuted }]}>No deposits yet</Text>
          )}
        </View>
      </ScrollView>

      {/* Contribution confirm popup (.pen U9BoS) — visible while a pending row is
          open. Balance/goal feed the live GOAL PROGRESS projection; the amount is
          controlled here (seeded from the row, editable). Confirm runs the paired
          transfer; Skip marks the row skipped; both close the popup. */}
      <PiggyContributionModal
        visible={confirmEntry != null}
        onClose={() => setConfirmEntry(null)}
        name={piggy.name}
        triggerType={piggy.triggerType}
        triggerDay={piggy.triggerDay}
        balancePaise={balance}
        goalPaise={piggy.goalAmountPaise}
        expenseBalancePaise={expenseBalance}
        amountPaise={editedAmountPaise}
        onAmountChange={setEditedAmountPaise}
        onConfirm={confirmContribution}
        onSkip={skipContribution}
      />

      {/* Delete confirmation — confirm-delete dialog variant (Cancel ghost · Delete danger). */}
      <Dialog
        visible={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={`Delete ${piggy.name}?`}
        body={deleteBody}
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setDeleteOpen(false) },
          { label: 'Delete', variant: 'danger', onPress: confirmDelete },
        ]}
      />
    </View>
  );
}
