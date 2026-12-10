// src/app/(tabs)/invest.tsx
// Investment bucket tab. Branches on useInvestmentData().screenState:
//   • EMPTY        (no confirmed investment entry) → BucketEmptyState, mirroring
//     design/hundi_design.pen frame KLsJd. Until income is confirmed the bucket
//     is empty.
//   • ACTIVE       (entries exist, nothing pending) → the populated layout:
//     universal BucketSummaryCard (Ready / Allocated / Invested) + "ALL ACTIVITY"
//     investment ledger (recurring SIPs + manual deploys + income allocations),
//     mirroring frame x7fie. The "RECENT"/single-entry variant (frame mdtur,
//     "Funded, No Buys Yet") is the same layout with a shorter ledger — it falls
//     out naturally from the entry list.
//   • ACTION-NEEDED (pending investment SIP due) → the ACTIVE layout plus an
//     "ACTION NEEDED" amber overline + an amber-stroked pending-SIP row above the
//     ledger, mirroring frame Kdx9o. Each row taps to Confirm (post the SIP deploy
//     to the bucket) or Skip (this cycle). actionNeeded takes priority over active.
// The Investment bucket is a one-way totalizer (10-investment.md): allocations add
// "ready to be invested" cash, deploys draw it down. SELLS ARE NOT TRACKED.
// Tapping a pending SIP row opens the Confirm SIP popup (CxqiZ, via the shared
// ConfirmModal — editable amount, type chip, NO payment selector per the .pen).
// The quick-add FAB speed-dial routes to Add Buy (l84MUT) / New Transfer (C7i3KR).

import { useState } from 'react';

import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';

import { BucketEmptyState } from '@/components/BucketEmptyState';
import { BucketSummaryCard } from '@/components/BucketSummaryCard';
import { ConfirmModal } from '@/components/ConfirmModal';
import { FabMenu } from '@/components/FabMenu';
import { ListItem } from '@/components/ListItem';
import { ordinal } from '@/core/date';
import { uncategorisedBucket } from '@/core/recurringBuckets';
import { useEntryRowLookup } from '@/state/useEntryRowLookup';
import { useInvestmentData } from '@/state/useInvestmentData';
import type { BucketEntry } from '@/db';
import { confirmRecurringEntry, entryCategory, skipRecurringEntry } from '@/db';
import type { PendingConfirmation } from '@/state/usePendingConfirmations';
import { useSplitIncomeByGroup } from '@/state/useSplitIncomeByGroup';
import { brandGradients, spacing, typography, useTheme } from '@/theme';
import { formatRupees } from '@/util/money';
import { entryRow, splitSharePercent } from '@/util/entryRow';

// Constant amber top-stop ($amber-top) for the "ACTION NEEDED" overline (a brand
// hue that doesn't theme-flip). Entry-row rendering comes from util/entryRow.
const AMBER_TOP = brandGradients.amber[0];

// Meta line for a pending SIP row, mirroring the .pen "Due today · Tap to confirm".
function pendingMeta(entry: BucketEntry, today = new Date()): string {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const diffDays = Math.round((startOfDay(new Date(entry.date)) - startOfDay(today)) / MS_PER_DAY);
  const lead =
    diffDays > 1 ? `Due in ${diffDays} days` : diffDays === 1 ? 'Due tomorrow' : diffDays === 0 ? 'Due today' : 'Overdue';
  return `${lead} · Tap to confirm`;
}

export default function Invest() {
  const theme = useTheme();
  const inv = useInvestmentData();

  // FAB speed-dial open state — local UI only.
  const [fabOpen, setFabOpen] = useState(false);
  // Shared taxonomy name→icon resolver for the ledger rows.
  const rowLookup = useEntryRowLookup();
  // groupId → income amount, so split-share rows show their REAL historical
  // percent ("Auto-split · 20%") (Home shows the same treatment).
  const splitIncomeByGroup = useSplitIncomeByGroup();

  // Confirm SIP popup target + the editable amount (controlled in paise).
  const [confirmTarget, setConfirmTarget] = useState<PendingConfirmation | null>(null);
  const [confirmAmountPaise, setConfirmAmountPaise] = useState(0);

  // Quick-add menu items, mirroring the .pen Zu8ch overrides on these frames:
  // Transfer → C7i3KR, Add investment → l84MUT.
  // Add-first, Transfer-second — consistent across all bucket tabs.
  const fabItems = [
    { icon: 'trending_up', label: 'Add investment', onPress: () => { setFabOpen(false); router.push('/invest/add'); } },
    { icon: 'swap_horiz', label: 'Transfer', onPress: () => { setFabOpen(false); router.push('/invest/transfer'); } },
  ];

  // Pre-resolve guard — the investment live query hasn't returned its first read
  // yet (fresh tab remount). Render a blank themed background for this ~1-frame
  // window so the EMPTY state never flashes before data lands. Once ready, branch.
  if (!inv.ready) {
    return <View style={{ flex: 1 }} />;
  }

  // EMPTY — until any confirmed investment entry exists. Keeps the empty shell.
  if (inv.screenState === 'empty') {
    return (
      <BucketEmptyState
        tab="invest"
        eyebrow="INVESTMENTS"
        title="Your investments arrive with income"
        icon="trending_up"
        // .pen uses $accent (indigo) for the Investment hero/eyebrow.
        accentColor={theme.accent}
        caption="Hundi keeps investment cash in its own bucket. Every income you confirm routes a share into Investment per your split — ready when you confirm a SIP or log a manual buy."
      />
    );
  }

  // Tap a pending SIP row → the Confirm SIP popup (CxqiZ), seeded with the
  // template default (Core Rule #1: nothing auto-posts).
  const onPendingPress = (p: PendingConfirmation) => {
    setConfirmAmountPaise(Math.abs(p.entry.amountPaise));
    setConfirmTarget(p);
  };
  const closeConfirm = () => setConfirmTarget(null);

  // `category` = the popup's pick for a legacy SIP with no investment type.
  const onConfirmSip = (category?: string) => {
    if (!confirmTarget || confirmAmountPaise <= 0) return;
    confirmRecurringEntry(confirmTarget.entry.id, { amountPaise: confirmAmountPaise, category });
    closeConfirm();
  };
  const onSkipSip = () => {
    if (confirmTarget) skipRecurringEntry(confirmTarget.entry.id);
    closeConfirm();
  };

  // Quiet category line inside the popup — the investment type read from the
  // entry (plain text, no chip — user call 2026-07-03).
  const confirmType = confirmTarget?.entry.investmentType ?? null;

  // Context line — the template's REAL schedule ("Repeats monthly · 5th"), never
  // an asserted label like "Monthly SIP". Omitted when the pending is template-less.
  const confirmSchedule = confirmTarget?.template
    ? { text: `Repeats monthly · ${ordinal(confirmTarget.template.scheduledDay)}` }
    : undefined;

  return (
    <View style={{ flex: 1 }}>
      {/* body — summary card, action-needed block, ALL ACTIVITY ledger. */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: spacing.s5, paddingTop: spacing.s2, paddingBottom: 120, gap: spacing.s3 }}
        showsVerticalScrollIndicator={false}
      >
        {/* hero-card — universal bucket summary (Ready / Allocated / Invested). */}
        <BucketSummaryCard
          remainingPaise={inv.readyPaise}
          remainingLabel="READY TO BE INVESTED"
          allocatedPaise={inv.allocatedPaise}
          allocatedLabel="ALLOCATED"
          spentPaise={inv.investedPaise}
          spentLabel="INVESTED"
        />

        {/* action-needed-block (frame Kdx9o) — "ACTION NEEDED" amber overline +
            one amber-stroked pending-SIP row per due investment recurring item. */}
        {inv.screenState === 'actionNeeded' ? (
          <View style={{ gap: spacing.s2 }}>
            <Text style={[typography.overline, { color: AMBER_TOP }]}>ACTION NEEDED</Text>
            {inv.pendingConfirmations.map((p) => (
              <ListItem
                key={p.entry.id}
                variant="actionNeeded"
                icon="priority_high"
                headline={p.entry.description ?? 'Confirmation needed'}
                supporting={pendingMeta(p.entry)}
                trailing={formatRupees(Math.abs(p.entry.amountPaise))}
                onPress={() => onPendingPress(p)}
              />
            ))}
          </View>
        ) : null}

        {/* ALL ACTIVITY — the investment ledger (allocations + deploys), newest
            first, rendered via the shared entryRow derivation. */}
        <View style={{ gap: spacing.s2 }}>
          <Text style={[typography.overline, { color: theme.textSecondary }]}>ALL ACTIVITY</Text>
          {inv.entries.map((entry) => {
            // Shared row derivation (util/entryRow) — instrument-type icon,
            // "MF SIP · May 5" meta, kind-driven color/sign (allocation green +,
            // transfer amber ± with the swap glyph, deploy red −). opts only
            // affect allocation SHARE rows — "Income split (For Investment)" +
            // the group's real percent; deploys/transfers ignore them.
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
                onPress={() => router.push(`/invest/${entry.id}`)}
              />
            );
          })}
        </View>
      </ScrollView>

      {/* Quick-add FAB + speed-dial overlay (frame Zu8ch). Floats bottom-end above
          the bottom nav; an open scrim closes it on tap. */}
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

      {/* CxqiZ — Confirm SIP popup: editable amount + type chip; NO payment
          selector (the .pen disables the paid-with group for SIPs). */}
      <ConfirmModal
        visible={confirmTarget != null}
        onClose={closeConfirm}
        overline="RECURRING INVESTMENT"
        name={confirmTarget?.entry.description ?? ''}
        categoryLine={confirmType ?? undefined}
        contextLine={confirmSchedule}
        amountLabel="AMOUNT"
        amountHelper="Pre-filled from your recurring amount · edit if changed"
        amountPaise={confirmAmountPaise}
        onAmountChange={setConfirmAmountPaise}
        confirmLabel="Confirm"
        skipLabel="Skip"
        confirmDisabled={confirmAmountPaise <= 0}
        // Ask for a type only when the pending ROW has none (legacy template).
        askCategory={confirmTarget ? uncategorisedBucket('investment', entryCategory(confirmTarget.entry)) : undefined}
        onConfirm={onConfirmSip}
        onSkip={onSkipSip}
      />
    </View>
  );
}
