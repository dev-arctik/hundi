// src/app/(tabs)/spend.tsx
// Expense tab route — renders the four Expense visual states (08-expense.md §4)
// from useExpenseData().screenState:
//   • empty         → BucketEmptyState (frame Cx0fW; budget arrives with income)
//   • fundedNoSpend → hero + piggy prompt + the allocation entry (frame MvqRu)
//   • active        → hero + piggy section + ACTION REQUIRED / UPCOMING / ALL
//                     EXPENSE lists + speed-dial FAB (frames VeH8N / w82WP —
//                     piggy layout is count-driven: 0 prompt / 1 card /
//                     2 half-width mini cards / 3+ rings)
//   • negative      → the active layout with the red over-budget hero + danger
//                     banner (Expense is the only bucket allowed below zero)
// The piggy section is the primary Piggy entry point (F-01). The ACTION
// REQUIRED section carries pending recurring confirms (→ VmDPA ConfirmModal,
// with PAID WITH) AND the cycle-end Leftover Redistribute tile (balance > 0 in
// the day-before-salary window) → /spend/redistribute. Posted entry rows render
// via the shared util/entryRow derivation (icon/headline/meta/color/sign).

import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Banner } from '@/components/Banner';
import { BucketEmptyState } from '@/components/BucketEmptyState';
import { ConfirmModal, overdueContextLine, seedPaymentMethod } from '@/components/ConfirmModal';
import { BucketSummaryCard } from '@/components/BucketSummaryCard';
import { ExpensePiggySection } from '@/components/ExpensePiggySection';
import { FabMenu } from '@/components/FabMenu';
import { ListItem } from '@/components/ListItem';
import { RedistributeLeftoverTile } from '@/components/RedistributeLeftoverTile';
import { formatShortDate } from '@/core/date';
import { uncategorisedBucket } from '@/core/recurringBuckets';
import type { BucketEntry } from '@/db';
import {
  confirmRecurringEntry,
  confirmUpcomingExpenseEarly,
  entryCategory,
  skipRecurringEntry,
  skipUpcomingRecurringEarly,
  templateCategory,
} from '@/db';
import { useEntryRowLookup } from '@/state/useEntryRowLookup';
import { useExpenseData } from '@/state/useExpenseData';
import type { UpcomingExpense } from '@/state/useExpenseData';
import type { PendingConfirmation } from '@/state/usePendingConfirmations';
import { usePiggyData } from '@/state/usePiggyData';
import { useSplitIncomeByGroup } from '@/state/useSplitIncomeByGroup';
import { brandGradients, spacing, typography, useTheme } from '@/theme';
import { formatRupees } from '@/util/money';
import { entryRow, splitSharePercent } from '@/util/entryRow';

// Constant amber top-stop — the ACTION REQUIRED hue and (per the .pen MvqRu)
// the allocation-row tint. Brand-constant like ListItem's actionNeeded stroke.
const AMBER_TOP = brandGradients.amber[0];

// "Due today / Due tomorrow / Due May 25 / Due 2 days ago · Tap to confirm".
function pendingMeta(entry: BucketEntry, today = new Date()): string {
  const sod = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((sod(new Date(entry.date)) - sod(today)) / 86_400_000);
  const lead =
    diff > 1
      ? `Due ${formatShortDate(entry.date)}`
      : diff === 1
        ? 'Due tomorrow'
        : diff === 0
          ? 'Due today'
          : `Due ${-diff} day${diff === -1 ? '' : 's'} ago`;
  return `${lead} · Tap to confirm`;
}

export default function Spend() {
  const theme = useTheme();
  const data = useExpenseData();
  const piggyData = usePiggyData();
  // Shared taxonomy name→icon LOOKUP for the entry rows (archived included so
  // past entries still resolve).
  const rowLookup = useEntryRowLookup();
  // groupId → income amount, so split-share rows show their REAL historical
  // percent ("Auto-split · 60%") (Home shows the same treatment).
  const splitIncomeByGroup = useSplitIncomeByGroup();

  const [fabOpen, setFabOpen] = useState(false);

  // VmDPA Confirm Recurring popup target (pending row, or early from UPCOMING).
  const [confirmTarget, setConfirmTarget] = useState<
    { kind: 'pending'; p: PendingConfirmation } | { kind: 'early'; u: UpcomingExpense } | null
  >(null);
  const [confirmAmountPaise, setConfirmAmountPaise] = useState(0);
  // PAID WITH pick inside the popup — seeded on open from the row / template's saved method, else none (F-60).
  const [confirmPayment, setConfirmPayment] = useState<string | null>(null);

  const state = data.screenState;

  // Pre-resolve guard — the expense live query hasn't returned its first read yet
  // (fresh tab remount). Render a blank themed background for this ~1-frame window
  // so the EMPTY state never flashes before data lands. Once ready, branch below.
  if (!data.ready) {
    return <View style={{ flex: 1 }} />;
  }

  if (state === 'empty') {
    // ── EMPTY — frame Cx0fW (unchanged: budget arrives with income). ────────
    return (
      <BucketEmptyState
        tab="spend"
        eyebrow="EXPENSES"
        title="Your budget arrives with income"
        icon="shopping_bag"
        accentColor={theme.accent}
        caption="Hundi keeps spending in its own bucket. Every income you confirm tops up your expense budget per your split — and you log spending from there."
      />
    );
  }

  // Shared row derivation (util/entryRow) — icon/headline/meta/color/sign all
  // come from the single cross-surface rule set (allocation green +, transfer
  // amber ±, spend red − with its category icon).
  const renderEntry = (entry: BucketEntry) => {
    // opts only affect allocation SHARE rows — "Income split (For Expense)" +
    // the group's real percent; spends/transfers ignore them.
    const row = entryRow(entry, rowLookup, theme, {
      splitPercent: splitSharePercent(entry, splitIncomeByGroup),
      forBucketSuffix: true,
    });
    return (
      <ListItem
        key={entry.id}
        icon={row.icon}
        iconColor={row.color}
        headline={row.headline}
        supportingParts={row.metaParts}
        trailing={row.label}
        trailingColor={row.color}
        onPress={() => router.push(`/spend/${entry.id}`)}
      />
    );
  };

  const openPending = (p: PendingConfirmation) => {
    setConfirmAmountPaise(Math.abs(p.entry.amountPaise));
    setConfirmPayment(seedPaymentMethod(p.entry.paymentMethod, p.template?.defaultPaymentMethod));
    setConfirmTarget({ kind: 'pending', p });
  };
  const openEarly = (u: UpcomingExpense) => {
    setConfirmAmountPaise(u.template.defaultAmountPaise);
    setConfirmPayment(seedPaymentMethod(u.template.defaultPaymentMethod));
    setConfirmTarget({ kind: 'early', u });
  };
  const closeConfirm = () => setConfirmTarget(null);

  // `category` = the popup's pick for a legacy uncategorised row/template.
  const onConfirmExpense = (category?: string) => {
    if (!confirmTarget || confirmAmountPaise <= 0) return;
    if (confirmTarget.kind === 'pending') {
      confirmRecurringEntry(confirmTarget.p.entry.id, {
        amountPaise: confirmAmountPaise,
        paymentMethod: confirmPayment ?? undefined,
        category,
      });
    } else {
      confirmUpcomingExpenseEarly(
        confirmTarget.u.template.id,
        confirmAmountPaise,
        confirmPayment ?? undefined,
        category,
      );
    }
    closeConfirm();
  };

  // Ask for a category when the pending ROW has none (early: the template's
  // default, which is what the confirmed row would carry).
  const confirmAskCategory =
    confirmTarget?.kind === 'pending'
      ? uncategorisedBucket('expense', entryCategory(confirmTarget.p.entry))
      : confirmTarget?.kind === 'early'
        ? uncategorisedBucket('expense', templateCategory(confirmTarget.u.template))
        : undefined;
  // Skip = "skip this cycle" for BOTH targets: pending flips the placeholder to
  // skipped; early writes a skipped placeholder so the due-day pending never
  // spawns and the UPCOMING row vanishes (e.g. bill already paid + logged
  // manually). The modal's ✕ stays dismiss-only (ask me later).
  const onSkipExpense = () => {
    if (confirmTarget?.kind === 'pending') skipRecurringEntry(confirmTarget.p.entry.id);
    else if (confirmTarget?.kind === 'early') skipUpcomingRecurringEarly(confirmTarget.u.template.id);
    closeConfirm();
  };

  const confirmName =
    confirmTarget?.kind === 'pending'
      ? confirmTarget.p.entry.description ?? ''
      : confirmTarget?.kind === 'early'
        ? confirmTarget.u.template.description
        : '';
  // Amber overdue context line ("Was due May 23 · 2 days overdue"), pending only — the shared builder Home uses too.
  const confirmContext = confirmTarget?.kind === 'pending' ? overdueContextLine(confirmTarget.p.entry.date) : undefined;
  // The category this confirm will record (F-60): the row's own (pending) or the template's default (early).
  // Omitted when there is none — the popup asks for one instead.
  const confirmCategoryLine =
    confirmTarget?.kind === 'pending'
      ? entryCategory(confirmTarget.p.entry)
      : confirmTarget?.kind === 'early'
        ? templateCategory(confirmTarget.u.template)
        : null;

  const showActionSection = data.pendingExpense.length > 0 || data.redistributeDue;

  const fabItems = [
    { icon: 'shopping_bag', label: 'Add expense', onPress: () => { setFabOpen(false); router.push('/spend/add'); } },
    { icon: 'swap_horiz', label: 'Transfer', onPress: () => { setFabOpen(false); router.push('/spend/transfer'); } },
  ];

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: spacing.s5,
          paddingTop: spacing.s2,
          paddingBottom: 120,
          gap: spacing.s3,
        }}
        showsVerticalScrollIndicator={false}
      >
        <BucketSummaryCard
          remainingPaise={data.balancePaise}
          remainingLabel="AVAILABLE TO SPEND"
          allocatedPaise={data.allocatedPaise}
          spentPaise={data.spentPaise}
        />

        {/* Over-budget danger banner (08-expense.md §4 negative rendering). */}
        {state === 'negative' ? (
          <Banner
            variant="danger"
            title="Over your Expense balance"
            body="You've spent more than your income allocation. Hundi keeps logging — your next income tops the bucket back up."
          />
        ) : null}

        {/* PIGGY BANKS — the primary Piggy entry point (F-01). */}
        <ExpensePiggySection
          piggies={piggyData.active}
          onStartOne={() => router.push('/piggy/create')}
          onSeeAll={() => router.push('/piggy')}
          onOpenPiggy={(id) => router.push(`/piggy/${id}`)}
        />

        {/* ACTION REQUIRED — pending recurring confirms + the cycle-end tile. */}
        {showActionSection ? (
          <View style={{ gap: spacing.s2 }}>
            <Text style={[typography.overline, { color: AMBER_TOP }]}>ACTION REQUIRED</Text>
            {data.pendingExpense.map((p) => (
              <ListItem
                key={p.entry.id}
                variant="actionNeeded"
                icon="priority_high"
                headline={p.entry.description ?? 'Confirmation needed'}
                supporting={pendingMeta(p.entry)}
                trailing={formatRupees(Math.abs(p.entry.amountPaise))}
                onPress={() => openPending(p)}
              />
            ))}
            {data.redistributeDue ? <RedistributeLeftoverTile balancePaise={data.balancePaise} /> : null}
          </View>
        ) : null}

        {/* UPCOMING — 5-day recurring-expense window; tap = early confirm. */}
        {data.upcomingExpense ? (
          <View style={{ gap: spacing.s2 }}>
            <Text style={[typography.overline, { color: theme.textSecondary }]}>UPCOMING</Text>
            <ListItem
              icon="event_repeat"
              iconColor={theme.accent}
              headline={data.upcomingExpense.template.description}
              supporting={`Due ${
                data.upcomingExpense.daysUntil === 0
                  ? 'today'
                  : data.upcomingExpense.daysUntil === 1
                    ? 'tomorrow'
                    : `in ${data.upcomingExpense.daysUntil} days`
              }`}
              trailing={formatRupees(data.upcomingExpense.template.defaultAmountPaise)}
              trailingColor={theme.accent}
              onPress={() => openEarly(data.upcomingExpense!)}
            />
          </View>
        ) : null}

        {/* ALL EXPENSE — every confirmed row, newest first, styled by kind. */}
        <View style={{ gap: spacing.s2 }}>
          <Text style={[typography.overline, { color: theme.textSecondary }]}>ALL EXPENSE</Text>
          {data.entries.map(renderEntry)}
        </View>
      </ScrollView>

      {/* Speed-dial FAB — Add expense / Transfer (the .pen Zu8ch pair). */}
      {fabOpen ? (
        <Pressable
          onPress={() => setFabOpen(false)}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: theme.scrim }}
        />
      ) : null}
      <View
        style={{
          position: 'absolute',
          right: spacing.s5,
          bottom: spacing.s5, // float above the navigator's persistent tab bar
          alignItems: 'flex-end',
        }}
      >
        <FabMenu items={fabItems} align="end" open={fabOpen} onOpenChange={setFabOpen} />
      </View>

      {/* VmDPA — Confirm Recurring Expense popup: editable amount + PAID WITH. */}
      <ConfirmModal
        visible={confirmTarget != null}
        onClose={closeConfirm}
        overline="RECURRING EXPENSE"
        name={confirmName}
        categoryLine={confirmCategoryLine ?? undefined}
        contextLine={confirmContext}
        amountLabel="AMOUNT"
        amountHelper="Pre-filled from your usual amount · edit if changed"
        amountPaise={confirmAmountPaise}
        onAmountChange={setConfirmAmountPaise}
        confirmLabel="Confirm"
        skipLabel="Skip"
        confirmDisabled={confirmAmountPaise <= 0}
        askCategory={confirmAskCategory}
        // PAID WITH — required; seeded row → template → none.
        paidWith={{ value: confirmPayment, onPick: setConfirmPayment }}
        onConfirm={onConfirmExpense}
        onSkip={onSkipExpense}
      />
    </View>
  );
}
