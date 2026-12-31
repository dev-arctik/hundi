// src/app/(tabs)/income.tsx
// Income tab route — renders all five Income visual states (07-income.md §4) as
// ONE screen, branching on useIncomeData().screenState (the reactive machine):
//   • empty            → "Add your first income" first-run layout (frame NEueh).
//   • salaryPending    → "Salary in N days" + salary stat card (frame DhA8r).
//   • active           → total-earned hero card + UPCOMING + RECENT income list
//                        + FAB (frame kkjwX). The normal populated tab.
//   • actionNeeded     → the active layout with an amber ACTION NEEDED pending
//                        salary row above RECENT + a bell badge (frame WaUoq).
//   • actionNeededDay1 → no prior entries: "Salary day is here" heading, split
//                        card, ACTION NEEDED row, "Add other income" CTA, bell
//                        badge (frame yoglO).
// Pure composition over shared components: AppBar, SplitLegend, Card, Button,
// ListItem (entry + actionNeeded rows), Icon, Fab, ConfirmModal.
// Tapping a pending ACTION NEEDED row (or the UPCOMING row, early) opens the
// Confirm Salary popup (§7 Sg5xn) with an editable amount: Confirm posts the
// atomic income split (pending → keyed to the placeholder; early → dated TODAY
// with cycle dedup); Deny skips this cycle for both (early → skipped placeholder).

import { useEffect, useState } from 'react';

import { ScrollView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ConfirmModal } from '@/components/ConfirmModal';
import { Fab } from '@/components/Fab';
import { Icon } from '@/components/Icon';
import { ListItem } from '@/components/ListItem';
import { SplitLegend } from '@/components/SplitSetter';
import { useEntryRowLookup } from '@/state/useEntryRowLookup';
import { useIncomeData } from '@/state/useIncomeData';
import type { UpcomingSalary } from '@/state/useIncomeData';
import type { PendingConfirmation } from '@/state/usePendingConfirmations';
import { useProfile } from '@/state/useProfile';
import { useSettings } from '@/state/useSettings';
import type { BucketEntry } from '@/db';
import {
  confirmRecurringEntry,
  confirmUpcomingIncomeEarly,
  entryCategory,
  getPendingConfirmations,
  skipRecurringEntry,
  skipUpcomingRecurringEarly,
  templateCategory,
} from '@/db';
import { formatShortDate, nextScheduledOccurrence } from '@/core/date';
import type { SalaryCycle } from '@/core/date';
import { uncategorisedBucket } from '@/core/recurringBuckets';
import { brandGradients, radius, spacing, typography, useTheme } from '@/theme';
import { formatRupees } from '@/util/money';
import { entryRow } from '@/util/entryRow';

// Constant amber top-stop (#F59E0B) = the .pen's $amber-top — the ACTION NEEDED
// overline hue, matching the ListItem actionNeeded stroke/icon/amount.
const AMBER_TOP = brandGradients.amber[0];

// Constant emerald top-stop (#34D399 bottom is used in the .pen) — confirmed income
// entry icons + amounts render green ($emerald). Uses the theme hue so it flips for
// contrast; matches how the .pen colors income allocations.

// Auto-split caption copy differs per state (NEueh "When you add income…",
// DhA8r "When your income comes…").
const SPLIT_CAPTION_EMPTY =
  'When you add income, hundi will automatically split it in different buckets based on your split.';
const SPLIT_CAPTION_PENDING =
  'When your income comes, hundi will automatically split it in different buckets based on your split.';

// --- Salary-cycle helpers (computed at render, never stored) ---

// "Salary in N days" with the N===0 / N===1 special cases (07-income.md Screen 2).
function countdownHeading(days: number): string {
  if (days <= 0) return 'Salary due today';
  if (days === 1) return 'Salary in 1 day';
  return `Salary in ${days} days`;
}

// What the hero chip's figure counts from.
// Before the first salary is ever confirmed there is no "last salary" to name, so it gives the actual start date.
function cycleLabel(cycle: SalaryCycle): string {
  if (cycle.basis === 'salary') return 'since last salary';
  if (cycle.basis === 'scheduled') return `since ${formatShortDate(cycle.start)}`;
  return 'this month';
}

// Meta line for a pending action-needed row, mirroring the .pen "Due today · Tap to
// confirm" / "Due May 25 · Tap to confirm". The lead phrase reflects whether the
// scheduled day is upcoming, today, or overdue (persists until resolved).
function pendingMeta(entry: BucketEntry, today = new Date()): string {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const diffDays = Math.round((startOfDay(new Date(entry.date)) - startOfDay(today)) / MS_PER_DAY);
  const lead =
    diffDays > 1
      ? `Due ${formatShortDate(new Date(entry.date))}`
      : diffDays === 1
        ? 'Due tomorrow'
        : diffDays === 0
          ? 'Due today'
          : 'Overdue';
  return `${lead} · Tap to confirm`;
}

export default function Income() {
  const theme = useTheme();
  const profile = useProfile();
  const settings = useSettings();
  const data = useIncomeData();
  // Shared taxonomy name→icon resolver for the RECENT rows (income-source icons;
  // archived included so old entries still resolve).
  const rowLookup = useEntryRowLookup();

  // Confirm Salary popup (Sg5xn) target: a pending ACTION NEEDED row, or an
  // early confirm from the UPCOMING row. Null = closed. The editable amount is
  // controlled here in paise so Confirm posts exactly what the user sees.
  const [confirmTarget, setConfirmTarget] = useState<
    { kind: 'pending'; p: PendingConfirmation } | { kind: 'early'; u: UpcomingSalary } | null
  >(null);
  const [confirmAmountPaise, setConfirmAmountPaise] = useState(0);

  // Active split from app_settings (informational here). Fall back to the
  // canonical default while the live query is still loading.
  const split = {
    expenses: settings?.expensesPct ?? 50,
    investments: settings?.investmentsPct ?? 40,
    savings: settings?.savingsPct ?? 10,
  };

  // Salary-pending computed values (only meaningful in the salaryPending state).
  const today = new Date();
  const salaryDay = profile?.salaryDay ?? null;
  const expectedIncome = profile?.monthlyExpectedIncome ?? 0;
  // Today-inclusive on purpose ("Salary due today") and clamped per month, so day 31 lands on Apr 30 / Feb 28, never a rollover into the next month (F-15 class).
  const nextSalary = salaryDay != null ? nextScheduledOccurrence(salaryDay, today) : null;
  const nextDate = nextSalary?.date ?? null;
  const days = nextSalary?.daysUntil ?? 0;

  const state = data.screenState;

  // Tap a pending action-needed row → the Confirm Salary popup (Sg5xn), seeded
  // with the placeholder's expected amount (Core Rule #1: nothing auto-posts).
  const onPendingPress = (p: PendingConfirmation) => {
    setConfirmAmountPaise(Math.abs(p.entry.amountPaise));
    setConfirmTarget({ kind: 'pending', p });
  };

  // Tap the UPCOMING row → early confirm (07-income.md §7): same popup, seeded
  // with the template default. On confirm the split is dated TODAY.
  const onUpcomingPress = (u: UpcomingSalary) => {
    setConfirmAmountPaise(u.template.defaultAmountPaise);
    setConfirmTarget({ kind: 'early', u });
  };

  // Deep link `/income?confirm=<entryId>` (Notification Center income card) → open the popup for that pending row exactly like tapping it.
  // Reads the DB synchronously rather than data.pendingIncome so a fresh mount can't race the live query (data.ready doesn't cover the pending list).
  // The param is always cleared so back/refocus never re-opens it; a resolved/missing row opens nothing.
  const { confirm: confirmParam } = useLocalSearchParams<{ confirm?: string }>();
  useEffect(() => {
    if (confirmParam == null) return;
    const entryId = Number(confirmParam);
    const target = getPendingConfirmations().find(
      (p) => p.entry.id === entryId && p.entry.bucketType === 'income',
    );
    // One-shot consume of a navigation event (the route param is external input, cleared right below), so the setState here can't cascade.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (target) onPendingPress(target);
    router.setParams({ confirm: undefined });
  }, [confirmParam]);

  const closeConfirm = () => setConfirmTarget(null);

  // Confirm posts the atomic split with the (possibly edited) amount; the live
  // queries re-render the tab once the rows land (Core Rule #2).
  // `category` = the popup's pick for a legacy income row/template with no source.
  const onConfirmSalary = (category?: string) => {
    if (!confirmTarget || confirmAmountPaise <= 0) return;
    if (confirmTarget.kind === 'pending') {
      confirmRecurringEntry(confirmTarget.p.entry.id, { amountPaise: confirmAmountPaise, category });
    } else {
      confirmUpcomingIncomeEarly(confirmTarget.u.template.id, confirmAmountPaise, category);
    }
    closeConfirm();
  };

  // Deny = "skip this cycle" for BOTH targets: pending flips the placeholder to
  // skipped; early writes a skipped placeholder so the due-day pending never
  // spawns and the UPCOMING row vanishes. The modal's ✕ stays dismiss-only.
  const onDenySalary = () => {
    if (confirmTarget?.kind === 'pending') skipRecurringEntry(confirmTarget.p.entry.id);
    else if (confirmTarget?.kind === 'early') skipUpcomingRecurringEarly(confirmTarget.u.template.id);
    closeConfirm();
  };

  // Popup display values — name + expected amount per target kind.
  const confirmName =
    confirmTarget?.kind === 'pending'
      ? confirmTarget.p.entry.description ?? ''
      : confirmTarget?.kind === 'early'
        ? confirmTarget.u.template.description
        : '';
  const confirmExpectedPaise =
    confirmTarget?.kind === 'pending'
      ? Math.abs(confirmTarget.p.entry.amountPaise)
      : confirmTarget?.kind === 'early'
        ? confirmTarget.u.template.defaultAmountPaise
        : 0;
  // Ask for a source when the pending ROW has none (early: the template's
  // default, which is what the confirmed income row would carry).
  const confirmAskCategory =
    confirmTarget?.kind === 'pending'
      ? uncategorisedBucket('income', entryCategory(confirmTarget.p.entry))
      : confirmTarget?.kind === 'early'
        ? uncategorisedBucket('income', templateCategory(confirmTarget.u.template))
        : undefined;

  // ── Shared sub-renders ──────────────────────────────────────────────────────

  // total-earned-card (frame kkjwX EqyOe) — raised hero: big green figure +
  // ALL-TIME EARNED overline + an accent "₹X since last salary" inset chip.
  const renderTotalEarnedCard = () => (
    <Card variant="elevated" padding={spacing.s3} radius={radius.md}>
      <View style={{ alignItems: 'center', gap: spacing.s2 }}>
        {/* One line, shrink-to-fit: paise make the figure up to 3 chars wider, and a 7-figure balance must never wrap. */}
        <Text numberOfLines={1} adjustsFontSizeToFit style={[typography.display, { color: theme.emerald, textAlign: 'center' }]}>
          {formatRupees(data.allTimeEarnedPaise)}
        </Text>
        <Text style={[typography.overline, { color: theme.textSecondary, textAlign: 'center' }]}>
          ALL-TIME EARNED
        </Text>
        {/* this-cycle chip — accent inset pill (NTQlj context-chip ref). */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.s1,
            paddingVertical: spacing.s1,
            paddingHorizontal: spacing.s3,
            borderRadius: radius.pill,
            backgroundColor: theme.accent + '14', // 8% accent tint — matches .pen #8B8FFF14
          }}
        >
          <Icon name="trending_up" size={16} color={theme.accent} />
          <Text style={[typography.caption, { color: theme.accent }]}>
            {formatRupees(data.thisCycleEarnedPaise)} {cycleLabel(data.cycle)}
          </Text>
        </View>
      </View>
    </Card>
  );

  // split-card (epDV5) — raised card wrapping the informational split legend. The
  // .pen shows an Edit affordance → /edit-split.
  const renderSplitCard = () => (
    <Card variant="elevated" padding={spacing.s5} radius={radius.md}>
      <SplitLegend value={split} onEdit={() => router.push('/edit-split')} />
    </Card>
  );

  // ACTION NEEDED block (frames WaUoq / yoglO) — amber overline + one amber-stroked
  // pending salary row per due income confirmation.
  const renderActionNeeded = () => (
    <View style={{ gap: spacing.s2 }}>
      <Text style={[typography.overline, { color: AMBER_TOP }]}>ACTION NEEDED</Text>
      {data.pendingIncome.map((p) => (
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
  );

  // UPCOMING block (frame kkjwX HQs5c) — shown only in `active` when an income
  // template occurrence falls within the 5-day window. Accent-colored row.
  const renderUpcoming = () => {
    if (!data.upcomingSalary) return null;
    const u = data.upcomingSalary;
    const tail =
      u.daysUntil === 0 ? 'today' : u.daysUntil === 1 ? 'in 1 day' : `in ${u.daysUntil} days`;
    return (
      <View style={{ gap: spacing.s2 }}>
        <Text style={[typography.overline, { color: theme.textSecondary }]}>UPCOMING</Text>
        <ListItem
          icon="calendar_today"
          iconColor={theme.accent}
          headline={`Salary · ${u.template.description}`}
          supporting={`${formatShortDate(u.date)} · ${tail}`}
          trailing={formatRupees(u.template.defaultAmountPaise)}
          trailingColor={theme.accent}
          onPress={() => onUpcomingPress(u)}
        />
      </View>
    );
  };

  // RECENT block (frames kkjwX LkIoo / WaUoq X0ylk) — confirmed income entries,
  // newest first, green icon + amount.
  const renderRecent = () => (
    <View style={{ gap: spacing.s2 }}>
      <Text style={[typography.overline, { color: theme.textSecondary }]}>RECENT</Text>
      {data.confirmedIncome.map((entry) => {
        // Shared row derivation (util/entryRow) — source-type icon, "Salary ·
        // May 25" meta, green plain amount (no sign) via entryVisual inside.
        const row = entryRow(entry, rowLookup, theme);
        return (
          <ListItem
            key={entry.id}
            icon={row.icon}
            iconColor={row.color}
            headline={row.headline}
            supportingParts={row.metaParts}
            trailing={row.label}
            trailingColor={row.color}
            onPress={() => router.push(`/income/${entry.id}`)}
          />
        );
      })}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      {!data.ready ? (
        // ── PRE-RESOLVE — the income/template live queries haven't returned their
        // first read yet (fresh tab remount). Render a blank body (background only)
        // for this ~1-frame window so the empty / salary-pending zero-states never
        // flash before real data lands. AppBar + bottom nav stay put.
        <View style={{ flex: 1 }} />
      ) : state === 'active' || state === 'actionNeeded' ? (
        // ── ACTIVE / ACTION NEEDED — frames kkjwX / WaUoq ─────────────────────
        // Scrollable: total-earned hero, split card, [ACTION NEEDED], [UPCOMING],
        // RECENT income list. ACTION NEEDED replaces UPCOMING when pending.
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
          {renderTotalEarnedCard()}
          {renderSplitCard()}
          {state === 'actionNeeded' ? renderActionNeeded() : renderUpcoming()}
          {renderRecent()}
        </ScrollView>
      ) : state === 'actionNeededDay1' ? (
        // ── DAY-1 ACTION NEEDED — frame yoglO ─────────────────────────────────
        // No prior entries: heading, split card, ACTION NEEDED row, "Add other
        // income" CTA. space-between fills the height.
        <View
          style={{
            flex: 1,
            paddingHorizontal: spacing.s5,
            paddingTop: spacing.s4,
            paddingBottom: spacing.s6,
            justifyContent: 'space-between',
          }}
        >
          {/* heading — accent eyebrow + H1 "Salary day is here". Top of three
              space-between children (heading / content block / button). */}
          <View style={{ gap: spacing.s1 }}>
            <Text
              style={[
                typography.caption,
                { color: theme.accent, letterSpacing: 1.2, fontFamily: typography.overline.fontFamily },
              ]}
            >
              INCOME
            </Text>
            <Text style={[typography.h1, { color: theme.textPrimary }]}>Salary day is here</Text>
          </View>

          {/* Content block — split card + action-needed, centered between the heading
              and the CTA (the middle space-between child), matching the empty/pending
              layout and the bucket empty states. */}
          <View style={{ gap: spacing.s6 }}>
            {renderSplitCard()}
            {renderActionNeeded()}
          </View>

          {/* CTA — "Add other income" → the Add Manual Income form (dADrZ). */}
          <Button label="Add other income" size="lg" onPress={() => router.push('/income/add')} />
        </View>
      ) : (
        // ── EMPTY / SALARY PENDING — frames NEueh / DhA8r ─────────────────────
        // Heading + state block + split card + CTA; space-between fills height.
        <View
          style={{
            flex: 1,
            paddingHorizontal: spacing.s5,
            paddingTop: spacing.s4,
            paddingBottom: spacing.s6,
            justifyContent: 'space-between',
          }}
        >
          {/* heading — accent eyebrow + H1 (text differs per state). Top of three
              space-between children (heading / content block / button), matching the
              bucket empty states so the layout balances the same way. */}
          <View style={{ gap: spacing.s1 }}>
            <Text
              style={[
                typography.caption,
                { color: theme.accent, letterSpacing: 1.2, fontFamily: typography.overline.fontFamily },
              ]}
            >
              INCOME
            </Text>
            <Text style={[typography.h1, { color: theme.textPrimary }]}>
              {state === 'salaryPending' ? countdownHeading(days) : 'Add your first income'}
            </Text>
          </View>

          {/* Content block — state block + split card, grouped with real s6 gaps and
              CENTERED between the heading and the CTA (the middle of three
              space-between children), so the empty space splits above and below it
              and the button reads balanced instead of stranded after one big void.
              The card+caption stay tight (s3) so the caption hugs the card. */}
          <View style={{ gap: spacing.s6 }}>
            {/* State block. salaryPending → stat card with its caption grouped tight
                beneath it (s3); empty → centered icon + auto-split caption stack. */}
            {state === 'salaryPending' ? (
              <View style={{ gap: spacing.s3 }}>
                <Card variant="elevated" padding={spacing.s4} radius={radius.md}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.s2 }}>
                    <Icon name="calendar_today" size={24} color={theme.accent} />
                    <Text style={[typography.h3, { color: theme.textPrimary }]}>{formatRupees(expectedIncome)}</Text>
                    <Text style={[typography.body, { color: theme.textSecondary }]}>·</Text>
                    <Text style={[typography.body, { color: theme.textSecondary }]}>
                      {nextDate ? formatShortDate(nextDate) : ''}
                    </Text>
                  </View>
                </Card>
                <Text style={[typography.body, { color: theme.textSecondary, textAlign: 'center' }]}>
                  {SPLIT_CAPTION_PENDING}
                </Text>
              </View>
            ) : (
              // Empty-only: accent stacks icon + auto-split caption (centered).
              <View style={{ alignItems: 'center', gap: spacing.s2 }}>
                <Icon name="stacks" size={40} color={theme.accent} />
                <Text style={[typography.body, { color: theme.textSecondary, textAlign: 'center' }]}>
                  {SPLIT_CAPTION_EMPTY}
                </Text>
              </View>
            )}

            {renderSplitCard()}
          </View>

          {/* CTA — pinned to the bottom (the lone trailing space-between child). */}
          <Button
            label={state === 'salaryPending' ? 'Add other income' : 'Add income'}
            size="lg"
            onPress={() => router.push('/income/add')}
          />
        </View>
      )}

      {/* Single Add-Income FAB — the income tab only ever adds income, so it's a
          plain FAB, not a speed-dial. Shown only on the populated active /
          actionNeeded layouts (frame kkjwX FAB); the empty / pending / day-1
          states use an inline CTA button instead, so no FAB there. */}
      {state === 'active' || state === 'actionNeeded' ? (
        <View
          style={{
            position: 'absolute',
            right: spacing.s5,
            bottom: spacing.s5, // float above the navigator's persistent tab bar
          }}
        >
          <Fab icon="add" onPress={() => router.push('/income/add')} />
        </View>
      ) : null}

      {/* Confirm Salary popup (Sg5xn) — shared ConfirmModal shell: editable
          amount + auto-split info banner + Deny/Confirm. */}
      <ConfirmModal
        visible={confirmTarget != null}
        onClose={closeConfirm}
        // "RECURRING INCOME" — structural (matches RECURRING EXPENSE/INVESTMENT):
        // this popup fires for ANY recurring income template (multi-job), not
        // just salary, so the overline must not assert "salary".
        overline="RECURRING INCOME"
        name={confirmName}
        amountLabel="AMOUNT RECEIVED"
        amountHelper={`Expected ${formatRupees(confirmExpectedPaise)} · edit if different`}
        amountPaise={confirmAmountPaise}
        onAmountChange={setConfirmAmountPaise}
        confirmLabel="Confirm"
        skipLabel="Deny"
        confirmDisabled={confirmAmountPaise <= 0}
        askCategory={confirmAskCategory}
        onConfirm={onConfirmSalary}
        onSkip={onDenySalary}
      >
        <Banner
          variant="info"
          icon="stacked_bar_chart"
          title="Your income will auto split"
          body="Whatever amount is added in the income will be automatically split and you will see it in the other buckets"
        />
      </ConfirmModal>
    </View>
  );
}
