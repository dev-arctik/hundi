// src/app/(tabs)/home.tsx
// Home — the "/home" route the OnboardingGate lands on once onboarding completes.
// A tab screen under the (tabs) navigator: it renders only its top AppBar + body;
// the persistent bottom nav is the navigator's custom tabBar (see (tabs)/_layout).
// Branches on home.screenState (useHomeData):
//   • EMPTY  (no income yet) → welcome hero + first-action CTAs, mirroring
//     design/hundi_design.pen frame pTS7O.
//     A pending confirmation that already exists (the day-1 salary right after onboarding) shows above the hero as the same ACTION NEEDED rows, so it can be confirmed from Home.
//   • FILLED (mid-cycle)     → available-to-spend hero, stat row, recent
//     activity, mirroring frame W9558 (piggy chip dropped 2026-07 — piggies
//     surface in the Expense section instead).
//   • OVER-BUDGET            → the filled layout with a danger Banner and an
//     "over budget" hero context, mirroring frame xeIgV. Triggered when
//     home.isOverBudget (Expense balance < 0).
//   • ACTION-NEEDED          → the filled layout with an "ACTION NEEDED" amber
//     overline + stacked amber-stroked pending-confirmation rows below the stat
//     row, mirroring frame G3ow2P. Tapping a row opens the shared ConfirmModal
//     parametrized by the pending's bucket type (income → salary split popup,
//     expense → PAID WITH chips, investment → SIP, piggy → contribution via
//     PiggyContributionModal) — same wiring as each tab's own popup. Confirm
//     posts to its bucket (income → atomic split); Skip/Deny skips this cycle.
//     actionNeeded takes priority over overBudget for the banner + context line.
//     The same block also carries the cycle-end Redistribute leftover tile while useExpenseData().redistributeDue holds (the Expense tab shows it too), even with no pending rows.
//   The hero figure and Daily Budget tile follow the balance SIGN in every state: a negative balance reads red, and the tile shows "₹0 / over by ₹X".
// The filled layout ends its top blocks with the update notice (UpdateBanner) when a newer GitHub release exists, below anything that needs action.
// The quick-add FAB speed-dial (frame W20nqV) is a local-UI overlay on top of the
// filled layout — open state held in `fabOpen`, scrim closes it.

import { useState } from 'react';

import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ConfirmModal, overdueContextLine, seedPaymentMethod } from '@/components/ConfirmModal';
import { Divider } from '@/components/Divider';
import { FabMenu } from '@/components/FabMenu';
import { HomeStatTile } from '@/components/HomeStatTile';
import { Icon } from '@/components/Icon';
import { ListItem } from '@/components/ListItem';
import { UpdateBanner } from '@/components/UpdateBanner';
import { PiggyContributionModal } from '@/components/PiggyContributionModal';
import { RedistributeLeftoverTile } from '@/components/RedistributeLeftoverTile';
import { ordinal } from '@/core/date';
import { uncategorisedBucket } from '@/core/recurringBuckets';
import { useEntryRowLookup } from '@/state/useEntryRowLookup';
import { useExpenseData } from '@/state/useExpenseData';
import { useFirstHomePermissionPrompt } from '@/state/useFirstHomePermissionPrompt';
import { useSplitIncomeByGroup } from '@/state/useSplitIncomeByGroup';
import { useHomeData } from '@/state/useHomeData';
import { usePiggyData } from '@/state/usePiggyData';
import { useProfile } from '@/state/useProfile';
import { openReleaseDownload, useUpdateBanner } from '@/updates/useUpdateCheck';
import type { BucketEntry } from '@/db';
import { confirmRecurringEntry, entryCategory, skipRecurringEntry } from '@/db';
import type { PendingConfirmation } from '@/state/usePendingConfirmations';
import { brandGradients, spacing, typography, useTheme } from '@/theme';
import { formatRupees, formatSignedRupees } from '@/util/money';
import { transferBlockReason } from '@/util/transferGuard';
import { entryDetailPath, entryRow, splitSharePercent } from '@/util/entryRow';

// Constant amber top-stop (#F59E0B) = the .pen's $amber-top — the action-needed
// overline hue, matching the ListItem actionNeeded stroke/icon/amount.
const AMBER_TOP = brandGradients.amber[0];

// Constant brand red-top (#EF4444) for expense entry icons + amounts — matches
// the .pen's $red-top on the entry rows (constant, not the theme.red hue).
const EXPENSE_RED = brandGradients.red[0];

// Meta line for a pending action-needed row, mirroring the .pen "Due today · Tap
// to confirm". The lead phrase reflects whether the scheduled day is upcoming,
// today, or overdue (it persists after the date until resolved).
function pendingMeta(entry: BucketEntry, today = new Date()): string {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const diffDays = Math.round((startOfDay(new Date(entry.date)) - startOfDay(today)) / MS_PER_DAY);
  const lead =
    diffDays > 1 ? `Due in ${diffDays} days` : diffDays === 1 ? 'Due tomorrow' : diffDays === 0 ? 'Due today' : 'Overdue';
  return `${lead} · Tap to confirm`;
}

// action-needed-block (frame G3ow2P): "ACTION NEEDED" amber overline + one amber-stroked row per pending confirmation.
// Shared by the filled layout and the day-1 empty state so both list pendings the same way; children append extra tiles (the redistribute tile).
function ActionNeededBlock({
  pendings,
  onPress,
  children,
}: {
  pendings: PendingConfirmation[];
  onPress: (p: PendingConfirmation) => void;
  children?: React.ReactNode;
}) {
  return (
    <View style={{ gap: spacing.s2 }}>
      <Text style={[typography.overline, { color: AMBER_TOP }]}>ACTION NEEDED</Text>
      {pendings.map((p) => (
        <ListItem
          key={p.entry.id}
          variant="actionNeeded"
          icon="priority_high"
          headline={p.entry.description ?? 'Confirmation needed'}
          supporting={pendingMeta(p.entry)}
          trailing={formatRupees(Math.abs(p.entry.amountPaise))}
          onPress={() => onPress(p)}
        />
      ))}
      {children}
    </View>
  );
}

export default function Home() {
  const theme = useTheme();
  const profile = useProfile();
  const home = useHomeData();
  // Only for the cycle-end redistribute signal, so Home and the Expense tab read the same redistributeDue.
  const expense = useExpenseData();
  const piggyData = usePiggyData();
  // Shared taxonomy name→icon resolver for the recent-activity rows (archived
  // categories included so old entries still resolve).
  const rowLookup = useEntryRowLookup();
  // groupId → income paise, for the split-share rows' real historical percent.
  const splitIncomeByGroup = useSplitIncomeByGroup();

  // FAB speed-dial open state — local UI only (frame W20nqV is an overlay).
  const [fabOpen, setFabOpen] = useState(false);

  // Confirm-popup target: the tapped pending row (all bucket types). Null =
  // closed. The editable amount is controlled here in paise so Confirm posts
  // exactly what the user sees; confirmPayment is the PAID WITH pick (expense).
  const [confirmTarget, setConfirmTarget] = useState<PendingConfirmation | null>(null);
  const [confirmAmountPaise, setConfirmAmountPaise] = useState(0);
  const [confirmPayment, setConfirmPayment] = useState<string | null>(null);

  // First landing on Home asks for notification permission once, after any open confirm closes (F-84).
  useFirstHomePermissionPrompt(confirmTarget != null);

  // Newer GitHub release to announce (checked at most once a day), or null when there is none or it was dismissed.
  const update = useUpdateBanner();

  // The quick-add menu items, top-to-bottom, mirroring W20nqV's Z3wAIJ overrides:
  // Quick-add speed-dial: Add Income (payments) → Add Expense (shopping_bag).
  const fabItems = [
    { icon: 'payments', label: 'Add Income', onPress: () => { setFabOpen(false); router.push('/income/add'); } },
    { icon: 'shopping_bag', label: 'Add Expense', onPress: () => { setFabOpen(false); router.push('/spend/add'); } },
  ];

  const name = profile?.name?.trim();
  const welcome = name ? `WELCOME, ${name.toUpperCase()}` : 'WELCOME';

  // Tap a pending action-needed row → the shared confirm popup (Core Rule #1:
  // nothing auto-posts), seeded with the placeholder's amount. The popup is
  // parametrized by the pending's bucket type below — every pending carries
  // bucketType + description on the ENTRY, incl. template-less
  // after_income_split piggy pendings (F-03).
  const onPendingPress = (p: PendingConfirmation) => {
    setConfirmAmountPaise(Math.abs(p.entry.amountPaise));
    // Expense confirms carry a PAID WITH pick — seeded from the row's saved method, else its template's, else none (F-60).
    if (p.entry.bucketType === 'expense') setConfirmPayment(seedPaymentMethod(p.entry.paymentMethod, p.template?.defaultPaymentMethod));
    setConfirmTarget(p);
  };
  const closeConfirm = () => setConfirmTarget(null);

  // Confirm posts to the entry's bucket with the (possibly edited) amount —
  // income runs the atomic split, piggy writes the paired ±transfer, expense
  // stamps the PAID WITH pick. `category` is the popup's pick for a legacy
  // uncategorised row (ConfirmModal only calls this once one is picked). The
  // live queries re-render Home automatically.
  const onConfirmPending = (category?: string) => {
    if (!confirmTarget || confirmAmountPaise <= 0) return;
    const { entry } = confirmTarget;
    confirmRecurringEntry(entry.id, {
      amountPaise: confirmAmountPaise,
      paymentMethod: entry.bucketType === 'expense' ? (confirmPayment ?? undefined) : undefined,
      category,
    });
    closeConfirm();
  };

  // Skip/Deny marks the pending row skipped for this cycle (nothing posted).
  const onSkipPending = () => {
    if (confirmTarget) skipRecurringEntry(confirmTarget.entry.id);
    closeConfirm();
  };

  const confirmType = confirmTarget?.entry.bucketType ?? null;

  // Legacy rows with no category (templates saved before it was required) — the
  // popup asks for one. Keyed off the ROW, never the template.
  const confirmAskCategory = confirmTarget
    ? uncategorisedBucket(confirmTarget.entry.bucketType, entryCategory(confirmTarget.entry))
    : undefined;

  // Piggy pendings confirm through PiggyContributionModal (live GOAL PROGRESS) —
  // resolve the piggy row (name / balance / goal) from the entry's piggy_bank_id.
  const confirmPiggy =
    confirmType === 'piggy' && confirmTarget?.entry.piggyBankId != null
      ? piggyData.active.find((p) => p.piggy.id === confirmTarget.entry.piggyBankId) ?? null
      : null;

  // The FALLBACK popup (piggy row unresolved) still moves money out of Expense, so it gets the same block as PiggyContributionModal (F-55).
  const fallbackPiggyBlock =
    confirmType === 'piggy' ? transferBlockReason('Expense', confirmAmountPaise, home.expenseBalancePaise) : undefined;

  // Amber overdue context line for expense confirms ("Was due May 23 · 2 days
  // overdue") — the shared builder spend.tsx uses too, so both read the same.
  const confirmExpenseContext =
    confirmType === 'expense' && confirmTarget ? overdueContextLine(confirmTarget.entry.date) : undefined;

  // Quiet category line — the category the confirm will record, read from the ROW (SIP: investment type; expense: expense category, F-60).
  // Plain text, no chip (mirrors invest.tsx); omitted when the row has none (the popup then asks for one).
  const confirmCategoryLine =
    confirmTarget && (confirmType === 'investment' || confirmType === 'expense') ? entryCategory(confirmTarget.entry) : null;

  // Investment context line — the template's REAL schedule ("Repeats monthly ·
  // 5th"), never an asserted "Monthly SIP". Omitted when template-less (nullable
  // on PendingConfirmation). Mirrors invest.tsx.
  const confirmSipSchedule =
    confirmType === 'investment' && confirmTarget?.template
      ? { text: `Repeats monthly · ${ordinal(confirmTarget.template.scheduledDay)}` }
      : undefined;

  // The banner + "You're over budget" context key on screenState, not raw isOverBudget — actionNeeded takes priority (04-home-screen.md §State Machine), so a pending confirmation keeps those two normal. The hero figure and Daily Budget tile follow the balance SIGN instead (see heroColor / isOverspent below).
  const showOverBudget = home.screenState === 'overBudget';

  // Days-to-salary context line; "—" when no salary day is set. When over budget
  // the hero context is prefixed with "You're over budget · " (xeIgV).
  const daysContext = home.daysToSalary != null ? `${home.daysToSalary} days to salary` : '—';
  const heroContext = showOverBudget ? `You're over budget · ${daysContext}` : daysContext;

  // Hero colour follows the SIGN of the balance, not screenState: a negative figure is always red, even in actionNeeded where the banner + "over budget" context stay suppressed (the action list has priority). Otherwise a pending confirm painted "− ₹7,619" in accent purple while the Spend tab showed the same figure red. Uses theme-flipping theme.red to match BucketSummaryCard.
  const isOverspent = home.expenseBalancePaise < 0;
  const heroColor = isOverspent ? theme.red : theme.accent;

  // Daily Budget tile. When overspent there is no daily allowance, so it reads "₹0" in red with the deficit as "over by ₹X" (formatRupees is unsigned; "over by" carries the meaning). Presentation only: dailyBudgetPaise keeps its signed balance/days meaning in useHomeData.
  const dailyValue = isOverspent
    ? formatRupees(0)
    : home.dailyBudgetPaise != null
      ? formatSignedRupees(home.dailyBudgetPaise)
      : '—';
  const dailySub = isOverspent
    ? `over by ${formatRupees(home.expenseBalancePaise)}`
    : home.daysToSalary != null
      ? `per day · ${home.daysToSalary}d to salary`
      : 'per day';

  return (
    <View style={{ flex: 1 }}>
      {!home.ready ? (
        // ── PRE-RESOLVE — the income live query hasn't returned its first read
        // yet (fresh tab remount). Render a blank body (background only) for this
        // ~1-frame window instead of the EMPTY state, so "Add income to begin"
        // never flashes before real data lands. AppBar + bottom nav stay put.
        <View style={{ flex: 1 }} />
      ) : home.hasIncome ? (
        // ── FILLED (mid-cycle) — frame W9558 ──────────────────────────────────
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: spacing.s5, paddingTop: spacing.s1, paddingBottom: 120, gap: spacing.s4 }}
          showsVerticalScrollIndicator={false}
        >
          {/* over-budget-banner — danger Banner above the hero (xeIgV rVV5s),
              only in the overBudget state (suppressed when actionNeeded). */}
          {showOverBudget ? (
            <Banner
              variant="danger"
              title="Your Expense bucket is over its allocation."
              body="Review your spending."
            />
          ) : null}

          {/* hero-available — bare figure (Expense remaining), no card. Red +
              signed whenever negative (− ₹3,200), accent otherwise. */}
          <View style={{ alignItems: 'center', gap: spacing.s1, paddingVertical: spacing.s4 }}>
            <Text style={[typography.overline, { color: theme.textSecondary, textAlign: 'center' }]}>
              AVAILABLE TO SPEND
            </Text>
            {/* One line, shrink-to-fit: paise make the figure up to 3 chars wider, and a 7-figure balance must never wrap. */}
            <Text numberOfLines={1} adjustsFontSizeToFit style={[typography.display, { color: heroColor, textAlign: 'center' }]}>
              {formatSignedRupees(home.expenseBalancePaise)}
            </Text>
            <Text style={[typography.caption, { color: theme.textSecondary, textAlign: 'center' }]}>
              {heroContext}
            </Text>
          </View>

          {/* stat-row — Daily Budget + Top Category inset tiles. When the
              Expense balance is negative the daily-budget tile reads "₹0" in red
              with "over by ₹X" (any screenState). */}
          <View style={{ flexDirection: 'row', gap: spacing.s3 }}>
            <HomeStatTile
              icon="speed"
              iconColor={isOverspent ? theme.red : theme.accent}
              label="DAILY BUDGET"
              value={dailyValue}
              valueColor={isOverspent ? theme.red : undefined}
              sub={dailySub}
            />
            <HomeStatTile
              // Winner's own taxonomy icon; 'category' when unresolvable (e.g.
              // an "Uncategorized" winner), 'restaurant' for the no-spend dash.
              icon={
                home.topCategory
                  ? rowLookup('expense', home.topCategory.label) ?? 'category'
                  : 'restaurant'
              }
              iconColor={EXPENSE_RED}
              label="TOP CATEGORY"
              value={home.topCategory?.label ?? '—'}
              // Amount and share on their own lines: "₹550.50 · 100% of spend" didn't fit one half-width line.
              sub={
                home.topCategory
                  ? `${formatRupees(home.topCategory.totalPaise)}\n${home.topCategory.pctOfSpend}% of spend`
                  : 'No entries yet'
              }
            />
          </View>

          {/* action-needed-block (frame G3ow2P) — "ACTION NEEDED" amber overline
              + one amber-stroked pending-confirmation row per due recurring item.
              Sits below the stat row; the hero/stats stay normal. Each row taps to
              Accept (post to bucket; income → atomic split) or Deny (skip cycle). */}
          {home.screenState === 'actionNeeded' || expense.redistributeDue ? (
            <ActionNeededBlock pendings={home.pendingConfirmations} onPress={onPendingPress}>
              {expense.redistributeDue ? <RedistributeLeftoverTile balancePaise={expense.balancePaise} /> : null}
            </ActionNeededBlock>
          ) : null}

          {/* update notice — informational, so it sits below the action-needed block rather than competing with it. */}
          {update ? (
            <UpdateBanner
              version={update.release.version}
              onDownload={() => openReleaseDownload(update.release)}
              onDismiss={update.dismiss}
            />
          ) : null}

          <Divider />

          {/* Recent Activity — section label + up to 5 entry rows. */}
          <View style={{ gap: spacing.s3 }}>
            <Text style={[typography.overline, { color: theme.textSecondary }]}>RECENT ACTIVITY</Text>
            {home.recentEntries.length > 0 ? (
              <View style={{ gap: spacing.s2 }}>
                {home.recentEntries.map((entry) => {
                  // Shared row derivation (util/entryRow) — same icon/headline/
                  // meta/color as the bucket tabs, incl. the split-share
                  // "(For X)" + percent variant; taps open the entry detail
                  // (piggy rows open their piggy instead).
                  const row = entryRow(entry, rowLookup, theme, {
                    splitPercent: splitSharePercent(entry, splitIncomeByGroup),
                    forBucketSuffix: true,
                  });
                  const detailPath = entryDetailPath(entry);
                  return (
                    <ListItem
                      key={entry.id}
                      icon={row.icon}
                      iconColor={row.color}
                      headline={row.headline}
                      supportingParts={row.metaParts}
                      trailing={row.label}
                      trailingColor={row.color}
                      onPress={detailPath ? () => router.push(detailPath) : undefined}
                    />
                  );
                })}
              </View>
            ) : (
              <Text style={[typography.body, { color: theme.textSecondary, textAlign: 'center', paddingVertical: spacing.s4 }]}>
                No entries yet — tap + to log your first expense
              </Text>
            )}
          </View>
        </ScrollView>
      ) : (
        // ── EMPTY (no income yet) — frame pTS7O ───────────────────────────────
        // Scrolls so a day-1 pending row above the hero never squeezes the hero card on short screens.
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1, gap: spacing.s5, padding: spacing.s5 }}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ gap: spacing.s1 }}>
            <Text style={[typography.overline, { color: theme.accent }]}>{welcome}</Text>
            <Text style={[typography.h1, { color: theme.textPrimary }]}>Add income to begin</Text>
          </View>

          {/* Day 1: onboarding already spawned the salary as a pending row; list it so the first income can be confirmed right here. */}
          {home.pendingConfirmations.length > 0 ? (
            <ActionNeededBlock pendings={home.pendingConfirmations} onPress={onPendingPress} />
          ) : null}

          {/* Accent hero — fills the gap between heading and CTAs; white content. flexGrow (not flex) so it never shrinks below its own content. */}
          <Card variant="accent" style={{ flexGrow: 1, justifyContent: 'center' }}>
            <View style={{ alignItems: 'center', gap: spacing.s3 }}>
              <View style={{ width: 92, height: 92, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="payments" size={84} color="#FFFFFF" />
              </View>
              <View style={{ alignItems: 'center', gap: spacing.s1 }}>
                <Text style={[typography.h2, { color: '#FFFFFF', textAlign: 'center' }]}>
                  Your buckets are ready
                </Text>
                <Text style={[typography.body, { color: '#FFFFFFE6', textAlign: 'center' }]}>
                  Confirm your first income — Hundi will split it into Expense, Savings, and Investment
                  buckets automatically.
                </Text>
              </View>
            </View>
          </Card>

          {/* CTAs — primary income, ghost expense. */}
          <View style={{ gap: spacing.s2, alignItems: 'stretch' }}>
            <Button label="Add my first income" size="lg" onPress={() => router.push('/income')} />
            <Button
              label="Just exploring? Log an expense →"
              variant="ghost"
              size="sm"
              onPress={() => router.push('/spend')}
            />
          </View>
        </ScrollView>
      )}

      {/* Quick-add FAB + speed-dial overlay (frames W9558 FAB / W20nqV menu) —
          POPULATED home only. The empty state (pTS7O) already has its own "Add my
          first income" + "Log an expense" CTAs, which the FAB's two actions
          duplicate, so the FAB is hidden there (it also overlapped the ghost
          link). The FAB floats bottom-end above the bottom nav; when open, a
          full-screen scrim sits behind the menu and closes it on tap. */}
      {home.hasIncome ? (
        <>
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
            {/* FabMenu renders the +/× trigger AND the open speed-dial above it. We
                drive it controlled so the scrim and menu share one open state. */}
            <FabMenu items={fabItems} align="end" open={fabOpen} onOpenChange={setFabOpen} />
          </View>
        </>
      ) : null}

      {/* Piggy contribution confirm (.pen U9BoS) — pendings with a resolvable
          piggy row get the live GOAL PROGRESS popup, same as the piggy detail
          screen. Confirm writes the paired ±transfer; Skip marks it skipped. */}
      <PiggyContributionModal
        visible={confirmType === 'piggy' && confirmPiggy != null}
        onClose={closeConfirm}
        name={confirmPiggy?.piggy.name ?? confirmTarget?.entry.description ?? ''}
        triggerType={confirmPiggy?.piggy.triggerType}
        triggerDay={confirmPiggy?.piggy.triggerDay}
        balancePaise={confirmPiggy?.balance ?? 0}
        goalPaise={confirmPiggy?.piggy.goalAmountPaise ?? 1}
        expenseBalancePaise={home.expenseBalancePaise}
        amountPaise={confirmAmountPaise}
        onAmountChange={setConfirmAmountPaise}
        onConfirm={onConfirmPending}
        onSkip={onSkipPending}
      />

      {/* Shared confirm popup (§37) for the other bucket types — same copy +
          children as each tab's own wiring: income → Sg5xn (split banner, Deny),
          expense → VmDPA (overdue context + PAID WITH chips), investment →
          CxqiZ (type chip, no payment selector). Also the piggy FALLBACK when
          the piggy row can't be resolved (edge — no goal progress to project). */}
      <ConfirmModal
        visible={confirmTarget != null && !(confirmType === 'piggy' && confirmPiggy != null)}
        onClose={closeConfirm}
        overline={
          confirmType === 'income'
            ? 'RECURRING INCOME'
            : confirmType === 'investment'
              ? 'RECURRING INVESTMENT'
              : confirmType === 'piggy'
                ? 'PIGGY CONTRIBUTION'
                : 'RECURRING EXPENSE'
        }
        name={confirmTarget?.entry.description ?? ''}
        categoryLine={confirmCategoryLine ?? undefined}
        contextLine={
          // Routine notes stay quiet gray; only the overdue expense context is
          // amber (genuine attention).
          confirmType === 'investment'
            ? confirmSipSchedule
            : confirmType === 'piggy'
              ? { text: 'From your Expense bucket' }
              : confirmExpenseContext
        }
        amountLabel={confirmType === 'income' ? 'AMOUNT RECEIVED' : 'AMOUNT'}
        amountHelper={
          confirmType === 'income'
            ? `Expected ${formatRupees(Math.abs(confirmTarget?.entry.amountPaise ?? 0))} · edit if different`
            : confirmType === 'investment'
              ? 'Pre-filled from your recurring amount · edit if changed'
              : confirmType === 'piggy'
                ? 'Pre-filled from your planned contribution'
                : 'Pre-filled from your usual amount · edit if changed'
        }
        amountPaise={confirmAmountPaise}
        onAmountChange={setConfirmAmountPaise}
        confirmLabel="Confirm"
        skipLabel={confirmType === 'income' ? 'Deny' : 'Skip'}
        confirmDisabled={confirmAmountPaise <= 0 || !!fallbackPiggyBlock}
        amountError={fallbackPiggyBlock?.message}
        askCategory={confirmAskCategory}
        // VmDPA PAID WITH — expense confirms only; required, seeded row → template → none.
        paidWith={confirmType === 'expense' ? { value: confirmPayment, onPick: setConfirmPayment } : undefined}
        onConfirm={onConfirmPending}
        onSkip={onSkipPending}
      >
        {confirmType === 'income' ? (
          // Sg5xn middle — the auto-split info banner (mirrors income.tsx).
          <Banner
            variant="info"
            icon="stacked_bar_chart"
            title="Your income will auto split"
            body="Whatever amount is added in the income will be automatically split and you will see it in the other buckets"
          />
        ) : null}
      </ConfirmModal>
    </View>
  );
}
