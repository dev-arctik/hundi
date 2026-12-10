// src/app/piggy/[id]/archived.tsx
// Piggy Bank — Archived (read-only) detail (design/hundi_design.pen frame TGvoR).
// Reached from the Active list's "Archived (N)" section when the user taps a
// completed/redeemed piggy (status='completed'). Read-only: the shared
// PiggyDetailAppBar shows only a back button (no edit/delete). The piggy + its
// confirmed entries come from usePiggyDetail(id), which works for completed
// piggies too — the redeem '−' transfer and the contribution '+' entries are all
// confirmed, so the timeline already holds them. Balance nets to ₹0 post-redeem,
// so the hero displays the GOAL amount as "saved". Not reachable at runtime until
// the Redeem flow (kdyr8) lands and produces a completed piggy — built data-driven.

import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { Badge } from '@/components/Badge';
import { Banner } from '@/components/Banner';
import { DetailRow } from '@/components/DetailRow';
import { Divider } from '@/components/Divider';
import { ListItem } from '@/components/ListItem';
import { PiggyDetailAppBar } from '@/components/PiggyDetailAppBar';
import { ProgressRing } from '@/components/ProgressBar';
import type { BucketEntry, PiggyBank } from '@/db';
import { usePiggyDetail } from '@/state/usePiggyDetail';
import { spacing, typography, useTheme } from '@/theme';
import { formatCompactRupees, formatRupees } from '@/util/money';

// "Mon YYYY" from an ISO date (hero badge, caption, timeline rows). Empty if bad.
function monthYear(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

// "DD Mon YYYY" for the redeemed banner title (e.g. "12 Oct 2024").
function dayMonthYear(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

// Whole calendar months from `from` to `to` (≥ 0); null if either date is bad.
// Used for the "saved over N months" caption (created_at → completed_at).
function monthsBetween(from: string | null | undefined, to: string | null | undefined): number | null {
  if (!from || !to) return null;
  const a = new Date(from);
  const b = new Date(to);
  if (isNaN(a.getTime()) || isNaN(b.getTime())) return null;
  const months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  return Math.max(0, months);
}

// Past-tense funding label ("HOW IT WAS FUNDED" row). Mirrors the active Detail's
// triggerLabel but in past tense — and keeps the renamed "After salary split"
// (the .pen's "Direct cut after salary split" is intentionally replaced; see the
// FLAG in [id]/index.tsx triggerLabel).
function fundedLabel(p: PiggyBank): string {
  switch (p.triggerType) {
    case 'after_income_split':
      return 'After salary split';
    case 'specific_date':
      return p.triggerDay != null ? `Custom date · ${p.triggerDay}` : 'Custom date';
    default:
      return 'Manual';
  }
}

export default function PiggyArchivedScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const params = useLocalSearchParams<{ id: string }>();
  const id = Number(params.id);

  // usePiggyDetail reads the piggy + its CONFIRMED entries regardless of status,
  // so it serves the completed piggy as-is (history holds the redeem '−' transfer
  // and every '+' contribution). Balance/percent are unused here — the hero shows
  // the goal as "saved" since balance nets to ₹0 after redeem.
  const { piggy, history } = usePiggyDetail(id);

  if (!piggy) {
    return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  }

  const hasMonthly = piggy.monthlyAmountPaise != null && piggy.monthlyAmountPaise > 0;
  const goalCompact = formatCompactRupees(piggy.goalAmountPaise);
  const redeemedMonth = monthYear(piggy.completedAt);
  const monthsSaved = monthsBetween(piggy.createdAt, piggy.completedAt);

  // Hero caption — "Saved ₹X over N months · ₹Y/mo — funded entirely from your
  // Expense budget." The "· ₹Y/mo" clause is dropped for manual piggies (no monthly).
  const monthsClause = monthsSaved != null ? ` over ${monthsSaved} months` : '';
  const monthlyClause =
    hasMonthly && piggy.monthlyAmountPaise ? ` · ${formatCompactRupees(piggy.monthlyAmountPaise)}/mo` : '';
  const heroCaption = `Saved ${goalCompact}${monthsClause}${monthlyClause} — funded entirely from your Expense budget.`;

  // The contribution entries (positive), oldest-first, so we can find which one
  // crossed the goal (gets the 'celebration' glyph) and which is the first deposit
  // ('savings'); all others are recurring monthly ('calendar_month'). History from
  // usePiggyDetail is newest-first, hence the reverse for the cumulative pass.
  const contributionsOldestFirst = history
    .filter((e) => e.amountPaise > 0)
    .slice()
    .reverse();
  // Index (in oldest-first order) of the contribution whose running sum first
  // reaches the goal — the celebratory deposit. -1 if none cross (edge).
  let crossedIndex = -1;
  let running = 0;
  for (let i = 0; i < contributionsOldestFirst.length; i++) {
    running += contributionsOldestFirst[i].amountPaise;
    if (running >= piggy.goalAmountPaise) {
      crossedIndex = i;
      break;
    }
  }
  const goalCrossingEntryId = crossedIndex >= 0 ? contributionsOldestFirst[crossedIndex].id : null;
  const firstDepositEntryId = contributionsOldestFirst[0]?.id ?? null;

  // Per-row leading icon for a contribution: celebration (crossed the goal) wins,
  // then savings (the first/initial deposit), else calendar_month (recurring).
  const contributionIcon = (entry: BucketEntry): string => {
    if (entry.id === goalCrossingEntryId) return 'celebration';
    if (entry.id === firstDepositEntryId) return 'savings';
    return 'calendar_month';
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      {/* App bar (.pen C4gGYG on TGvoR) — read-only: back only, no edit/delete. */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <PiggyDetailAppBar title="Piggy Bank" onBack={() => router.back()} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.s5, paddingBottom: 40 + insets.bottom, gap: spacing.s5 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero — redeemed badge, name, the emerald goal ring, the saved-caption. */}
        <View style={{ alignItems: 'center', gap: spacing.s2, alignSelf: 'stretch' }}>
          <Badge text={`Redeemed · ${redeemedMonth}`} tone="emerald" dot />

          <Text style={[typography.h1, { color: theme.textPrimary, textAlign: 'center' }]}>
            {piggy.name}
          </Text>

          {/* Full emerald ring (value 1) — the celebration treatment, 100% saved. */}
          <ProgressRing value={1} variant="goal" size={240}>
            <Text style={[typography.overline, { color: theme.emerald }]}>REDEEMED</Text>
            <Text style={[typography.number, { color: theme.emerald }]}>100%</Text>
            <Text style={[typography.caption, { color: theme.textPrimary }]}>{`${goalCompact} saved`}</Text>
          </ProgressRing>

          <Text style={[typography.caption, { color: theme.textSecondary, textAlign: 'center' }]}>
            {heroCaption}
          </Text>
        </View>

        <Divider />

        {/* Detail list — MONTHLY CONTRIBUTION (only if scheduled), GOAL, funding. */}
        <View style={{ gap: spacing.s4, alignSelf: 'stretch' }}>
          {hasMonthly && piggy.monthlyAmountPaise ? (
            <DetailRow
              label="MONTHLY CONTRIBUTION"
              value={formatCompactRupees(piggy.monthlyAmountPaise)}
            />
          ) : null}
          <DetailRow label="GOAL" value={formatRupees(piggy.goalAmountPaise)} />
          <DetailRow label="HOW IT WAS FUNDED" value={fundedLabel(piggy)} />
        </View>

        {/* Redeemed banner (.pen LgXBb → ref K1n91) — the raised info Banner card. */}
        <Banner
          variant="info"
          icon="savings"
          title={`Redeemed on ${dayMonthYear(piggy.completedAt)}`}
          body={`${formatRupees(piggy.goalAmountPaise)} was returned to your Expense budget. The purchase is logged separately as an expense.`}
        />

        {/* DEPOSIT HISTORY — confirmed entries newest-first. The redeem '−' transfer is accent + undo.
            '+' contributions are accent too, matching the active Detail's rows (F-17; the .pen's amber was the outlier). */}
        <View style={{ gap: spacing.s3, alignSelf: 'stretch' }}>
          <Text style={[typography.overline, { color: theme.textSecondary }]}>DEPOSIT HISTORY</Text>
          {history.map((entry) => {
            // The redeem transfer (the single negative confirmed entry): accent
            // 'undo', "Redeemed → Expense", "− ₹amount".
            const isRedeem = entry.kind === 'transfer' && entry.amountPaise < 0;
            if (isRedeem) {
              return (
                <ListItem
                  key={entry.id}
                  icon="undo"
                  iconColor={theme.accent}
                  headline="Redeemed → Expense"
                  supporting={monthYear(entry.date)}
                  trailing={`− ${formatRupees(entry.amountPaise)}`}
                  trailingColor={theme.accent}
                />
              );
            }
            // A '+' contribution: accent, glyph per its role in the funding timeline.
            const isFinal = entry.id === goalCrossingEntryId;
            return (
              <ListItem
                key={entry.id}
                icon={contributionIcon(entry)}
                iconColor={theme.accent}
                headline={
                  isFinal
                    ? 'Monthly contribution · goal reached'
                    : entry.description ?? 'Monthly contribution'
                }
                supporting={monthYear(entry.date)}
                trailing={`+ ${formatRupees(entry.amountPaise)}`}
                trailingColor={theme.accent}
              />
            );
          })}
        </View>

        {/* Footer (.pen R4InOA) — centered muted "Archived · read-only" line. */}
        <Text style={[typography.caption, { color: theme.textMuted, textAlign: 'center' }]}>
          Archived · read-only
        </Text>
      </ScrollView>
    </View>
  );
}
