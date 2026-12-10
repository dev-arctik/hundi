// src/app/piggy/index.tsx
// Piggy Banks list root — first screen of the Piggy Bank vertical slice
// (11-piggy-bank.md §3 Screen 1). Pushed from the Expense/Spend tab, NOT a
// bottom-nav tab — native back / router pop returns to the caller, so there is
// intentionally no in-app back arrow. Branches on usePiggyData().screenState:
//   • empty  → centered Empty state (no goals yet), design frame MXtVf.
//   • active → the goals list (frame FlEkX / ESVnK): "YOUR GOALS" + one PiggyCard
//     per active goal, a collapsible "Archived (N)" section, and a create FAB.
// usePiggyData is a drizzle live query, so a goal created in /piggy/create shows
// on return automatically.

import { useState } from 'react';

import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Fab } from '@/components/Fab';
import { Icon } from '@/components/Icon';
import { ListItem } from '@/components/ListItem';
import { PiggyCard } from '@/components/PiggyCard';
import type { PiggyBank } from '@/db';
import { usePiggyData } from '@/state/usePiggyData';
import type { PiggyWithBalance } from '@/state/usePiggyData';
import { spacing, typography, useTheme } from '@/theme';
import { formatCompactRupees, formatRupees } from '@/util/money';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Whole months elapsed since an ISO date (floor of day-diff / ~30.44).
function monthsSince(iso: string, now = new Date()): number {
  const start = new Date(iso);
  if (isNaN(start.getTime())) return 0;
  const days = Math.floor((now.getTime() - start.getTime()) / MS_PER_DAY);
  return Math.max(0, Math.floor(days / 30.44));
}

// "Mon YYYY" from an ISO date (archived subtitle + manual-piggy fallback).
function monthYear(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

// Goal line: "₹45k of ₹120k" (+ " · ₹5k/mo" when a monthly contribution is set).
function goalText(balance: number, p: PiggyBank): string {
  const base = `${formatCompactRupees(balance)} of ${formatCompactRupees(p.goalAmountPaise)}`;
  return p.monthlyAmountPaise != null ? `${base} · ${formatCompactRupees(p.monthlyAmountPaise)}/mo` : base;
}

// Timeline line. Scheduled piggies show "N months in · ~M months to go" (ETA from
// the monthly contribution); manual piggies have no monthly, so no ETA — show the
// elapsed months only (or "Started Mon YYYY" before the first full month).
// FLAG: the manual-piggy wording below is a best guess pending design review.
function timelineText(balance: number, p: PiggyBank): string {
  const monthsIn = monthsSince(p.createdAt);
  const inPhrase = monthsIn > 0 ? `${monthsIn} months in` : `Started ${monthYear(p.createdAt)}`;
  if (p.monthlyAmountPaise != null && p.monthlyAmountPaise > 0) {
    const remaining = Math.max(0, p.goalAmountPaise - balance);
    const monthsToGo = Math.ceil(remaining / p.monthlyAmountPaise);
    return `${inPhrase} · ~${monthsToGo} months to go`;
  }
  return inPhrase;
}

export default function PiggyList() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { active, completed, screenState } = usePiggyData();

  // Archived section collapse — local UI only (closed by default).
  const [archivedOpen, setArchivedOpen] = useState(false);

  const openCreate = () => router.push('/piggy/create');

  // EMPTY — no active goals yet. Centered savings icon + copy + CTA (frame MXtVf).
  if (screenState === 'empty') {
    return (
      <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
        <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
          <AppBar title="Piggy Banks" />
        </View>

        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.s5, gap: spacing.s5 }}>
          <Icon name="savings" size={80} color={theme.accent} />

          <View style={{ alignSelf: 'stretch', alignItems: 'center', gap: spacing.s3 }}>
            <Text style={[typography.h3, { color: theme.textPrimary, textAlign: 'center', alignSelf: 'stretch' }]}>
              No piggy banks yet
            </Text>
            <Text style={[typography.body, { color: theme.textSecondary, textAlign: 'center', alignSelf: 'stretch' }]}>
              Set aside money from your Expense budget for specific goals — a trip, a gadget, an emergency fund.
            </Text>
          </View>

          <View style={{ alignSelf: 'stretch' }}>
            <Button label="Create your first piggy" variant="primary" size="lg" onPress={openCreate} />
          </View>
        </View>
      </View>
    );
  }

  // ACTIVE — the goals list. AppBar carries a trailing "add" action (.pen UCeal
  // trailing slot, glyph 'add'); the FAB is the primary create affordance.
  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title="Piggy Banks" trailingActions={[{ icon: 'add', onPress: openCreate }]} />
      </View>

      {/* body — YOUR GOALS label, the active piggy cards, then the archived section. */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: spacing.s5, paddingTop: spacing.s2, paddingBottom: 140, gap: spacing.s4 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[typography.overline, { color: theme.textSecondary }]}>YOUR GOALS</Text>

        {active.map(({ piggy, balance, pendingCount }: PiggyWithBalance) => {
          const progress = clamp01(balance / piggy.goalAmountPaise);
          return (
            <PiggyCard
              key={piggy.id}
              icon={piggy.icon}
              name={piggy.name}
              goalText={goalText(balance, piggy)}
              percent={Math.min(100, Math.round(progress * 100))}
              progress={progress}
              timeline={timelineText(balance, piggy)}
              // Live pending-row count (F-06): the action-required look (ESVnK) lights up whenever a contribution awaits confirmation.
              actionRequired={pendingCount > 0 ? pendingCount : undefined}
              onPress={() => router.push(`/piggy/${piggy.id}`)}
              onTopUp={() => router.push(`/piggy/${piggy.id}/topup`)} // TODO: Top Up screen (built next)
              onWithdraw={() => router.push(`/piggy/${piggy.id}/withdraw`)} // TODO: Withdraw screen (built next)
            />
          );
        })}

        {/* archived-wrap — only when there are completed goals. A "Archived (N)"
            filter-dropdown chip toggles a list of redeemed entry rows. */}
        {completed.length > 0 ? (
          <View style={{ gap: spacing.s3, paddingTop: spacing.s3 }}>
            <Chip
              label={`Archived (${completed.length})`}
              trailing="dropdown"
              onPress={() => setArchivedOpen((v) => !v)}
            />
            {archivedOpen
              ? completed.map((p) => (
                  <ListItem
                    key={p.id}
                    icon="check_circle"
                    iconColor={theme.amber}
                    headline={p.name}
                    supporting={`Redeemed · ${monthYear(p.completedAt)}`}
                    // Trailing = the GOAL amount (balance is ₹0 post-redeem), not live balance.
                    trailing={formatRupees(p.goalAmountPaise)}
                    onPress={() => router.push(`/piggy/${p.id}/archived`)}
                  />
                ))
              : null}
          </View>
        ) : null}
      </ScrollView>

      {/* create-piggy-fab (.pen lLJ14) — bottom-right, opens the Create flow. */}
      <View style={{ position: 'absolute', right: spacing.s5, bottom: spacing.s5 + insets.bottom }}>
        <Fab icon="add" size="md" onPress={openCreate} />
      </View>
    </View>
  );
}
