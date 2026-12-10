// src/app/(tabs)/save.tsx
// Savings bucket tab — renders all populated states (09-savings.md §4) as ONE
// screen, branching on useSavingsData().screenState (the reactive machine):
//   • empty         → BucketEmptyState with Savings copy (frame kPLXk). Allocations
//                     arrive silently via income auto-split, so no CTA — purely
//                     informational. Kept intact from the original empty shell.
//   • fundedNoSpend → the active layout (allocation entries exist, nothing spent
//                     yet) — frame Padiu. Single FAB instead of the speed-dial.
//   • active         → BucketSummaryCard (Allocated/Spent/Remaining) + ALL SPEND
//                     entry list + Add-spend/Transfer FAB speed-dial — frame vppp3.
// Savings has NO recurring-confirmation popups (allocations are silent) and NO
// "savings used" mechanic — withdrawals are single −entries (kind=spend, with a
// Spend Reason) or paired transfer −entries (09-savings.md §1.1). Uses money_bag
// for the bucket glyph (the `savings` piggy glyph is reserved for the Piggy Bank).
//
// Savings accent = theme.accent (indigo) — the .pen colors the vppp3 hero $accent
// and the save nav item with the brand accent. Posted entry rows render via the
// shared util/entryRow derivation (spend-reason icon, kind-driven color/sign).

import { useState } from 'react';

import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';

import { BucketEmptyState } from '@/components/BucketEmptyState';
import { BucketSummaryCard } from '@/components/BucketSummaryCard';
import { FabMenu } from '@/components/FabMenu';
import { ListItem } from '@/components/ListItem';
import { useEntryRowLookup } from '@/state/useEntryRowLookup';
import { useSavingsData } from '@/state/useSavingsData';
import { useSplitIncomeByGroup } from '@/state/useSplitIncomeByGroup';
import { spacing, typography, useTheme } from '@/theme';
import { entryRow, splitSharePercent } from '@/util/entryRow';

export default function Save() {
  const theme = useTheme();
  const data = useSavingsData();
  // Shared taxonomy name→icon resolver for the entry rows (spend reasons live
  // in the spend_reason taxonomy; archived included so old rows still resolve).
  const rowLookup = useEntryRowLookup();
  // groupId → income amount, so split-share rows show their REAL historical
  // percent ("Auto-split · 20%") (Home shows the same treatment).
  const splitIncomeByGroup = useSplitIncomeByGroup();

  // FAB speed-dial open state — local UI only (the active state uses a speed-dial;
  // fundedNoSpend uses a single FAB, 09-savings.md §4 transition notes).
  const [fabOpen, setFabOpen] = useState(false);

  // Pre-resolve guard — the savings live query hasn't returned its first read yet
  // (fresh tab remount). Render a blank themed background for this ~1-frame window
  // so the EMPTY state never flashes before data lands. Once ready, branch below.
  if (!data.ready) {
    return <View style={{ flex: 1 }} />;
  }

  // ── EMPTY — frame kPLXk (unchanged from the original empty shell) ────────────
  if (data.screenState === 'empty') {
    return (
      <BucketEmptyState
        tab="save"
        eyebrow="SAVINGS"
        title="Your savings arrive with income"
        icon="money_bag"
        accentColor={theme.accent}
        caption="Hundi keeps savings in its own bucket. Every income you confirm routes a share into Savings per your split — automatic, no transfers needed."
      />
    );
  }

  // The quick-add menu items for the speed-dial, mirroring the osVVT FAB
  // overrides — Transfer → vX2Dy, Add spend → CsIBb.
  // Add-first, Transfer-second — consistent across all bucket tabs.
  const fabItems = [
    { icon: 'trending_down', label: 'Add spend', onPress: () => { setFabOpen(false); router.push('/save/add'); } },
    { icon: 'swap_horiz', label: 'Transfer', onPress: () => { setFabOpen(false); router.push('/save/transfer'); } },
  ];

  // ── ACTIVE / FUNDED-NO-SPEND — frames vppp3 / Padiu ──────────────────────────
  // Both render the summary card + entry list + the same Add-spend/Transfer
  // speed-dial FAB (parity with the other tabs in every state).
  return (
    <View style={{ flex: 1 }}>
      {/* body — summary card + entry list. */}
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
        {/* bucket-summary-card (wrLwj) — Remaining hero + Allocated/Spent inset stats.
            Negative balance renders the hero red inline (09-savings.md §4). */}
        <BucketSummaryCard
          remainingPaise={data.balancePaise}
          remainingLabel="REMAINING IN SAVINGS"
          allocatedPaise={data.allocatedPaise}
          spentPaise={data.spentPaise}
        />

        {/* entries-section (DIF7B) — "ALL SPEND" header + one entry-row per savings
            entry, newest first. Each row tints by direction (alloc/spend/transfer). */}
        <View style={{ gap: spacing.s2 }}>
          <Text style={[typography.overline, { color: theme.textSecondary }]}>ALL SPEND</Text>
          {data.entries.length > 0 ? (
            data.entries.map((entry) => {
              // Shared row derivation (util/entryRow) — spend-reason icon,
              // headline fallbacks, "reason · date" meta, kind-driven color/sign.
              // opts only affect allocation SHARE rows — "Income split (For
              // Savings)" + the group's real percent; spends/transfers ignore them.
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
                  onPress={() => router.push(`/save/${entry.id}`)}
                />
              );
            })
          ) : (
            // fundedNoSpend — allocations exist but nothing spent yet (frame Padiu).
            <Text
              style={[
                typography.body,
                { color: theme.textSecondary, textAlign: 'center', paddingVertical: spacing.s4 },
              ]}
            >
              No withdrawals yet — your savings are growing with each income.
            </Text>
          )}
        </View>
      </ScrollView>

      {/* FAB — Add-spend / Transfer speed-dial (osVVT), shown in EVERY state for
          parity with the other tabs (the + opens the same menu everywhere; a
          transfer is valid even in fundedNoSpend since an allocation balance
          exists). Floats bottom-end above the bottom nav; scrim closes it. */}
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
    </View>
  );
}
