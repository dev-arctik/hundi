// src/state/useNotificationFeed.ts
// Reactive Notification-Center feed — the data source for /notifications (the RN
// realization of design/hundi_design.pen frame iydGo). It MERGES live-derived
// actionable cards with the persisted notification log (F-29):
//
//   TODAY · NEW      — live pending confirmations (usePendingConfirmations). NOT
//                      logged; they resolve by confirm/skip on the entry itself.
//   NEEDS ATTENTION  — live dismissible alerts (over-budget / redistribute-due,
//                      from useExpenseData). Each carries a stable per-cycle
//                      dedup_key; a dismissed one (per the log) is filtered out
//                      here so Dismiss STICKS while the cause holds.
//                      Also an available app update, which is never logged: it
//                      stays until it is installed or skipped.
//   EARLIER          — REAL stored history from the `notifications` table
//                      (useNotificationLog), ordered fired_at desc: piggy-goal
//                      items, scheduler-fired reminders, and past (now-cleared)
//                      alerts the user had dismissed.
//
// This hook is PURE derivation — it performs NO writes. The dismissible/informational
// alerts that SHOULD be persisted are surfaced via `toLog`; the Center screen runs
// an effect that upserts them (insert-if-absent) so render stays write-free.

import { formatRupees, formatSignedRupees } from '@/util/money';
import type { LogNotificationArgs, NotificationRecord } from '@/db';
import { useHasUpdateNotice } from '@/updates/useUpdateCheck';

import { useExpenseData } from './useExpenseData';
import { useNotificationLog } from './useNotificationLog';
import { usePendingConfirmations } from './usePendingConfirmations';
import type { PendingConfirmation } from './usePendingConfirmations';
import { usePiggyData } from './usePiggyData';

// Paise → "₹45,000" (shared money util). Aliased so the hook body reads cleanly.
const formatAmount = formatRupees;

// Which filter chip a feed item belongs to (the .pen All / Income / Spend / Alerts
// row). 'all' is implicit (every item matches All); items carry one specific tag.
export type FeedFilter = 'income' | 'spend' | 'alerts';

// One actionable button on a feed card. label + intent; the screen maps `kind`
// to the real handler (confirm/skip the pending entry, dismiss the alert, or
// route somewhere).
export type FeedAction =
  | { kind: 'confirmPending'; label: string }
  | { kind: 'skipPending'; label: string }
  | { kind: 'route'; label: string; route: FeedRoute }
  | { kind: 'dismiss'; label: string };

// In-app routes a feed item can deep-link to. Kept as a union so the screen's
// router.push targets stay typo-safe and centralised. The piggy-detail variant is
// templated (an after_income_split piggy pending deep-links to its own detail).
export type FeedRoute =
  | '/income'
  | '/spend'
  | '/spend/redistribute'
  | '/save'
  | '/invest'
  | `/piggy/${number}`
  | `/income?confirm=${number}`;

// Deep link that opens the Income tab's Confirm Salary popup for one pending income row.
// Income cards route here instead of skipping/one-tap confirming, so the user always sees (and can edit) the amount before the atomic split (F-44).
export function incomeConfirmRoute(entryId: number): FeedRoute {
  return `/income?confirm=${entryId}`;
}

// The "TODAY · NEW" / "NEEDS ATTENTION" actionable section group.
export type FeedSection = 'today' | 'attention' | 'earlier';

export type FeedItem = {
  /** Stable key for the list (unique within a render). */
  id: string;
  /** Which dated/severity section this item renders under. */
  section: FeedSection;
  /** Which filter chip(s) this item answers to (besides the implicit All). */
  filter: FeedFilter;
  /** Material Symbols Rounded ligature for the leading inset tile. */
  icon: string;
  /** One of the brand hues for the icon (resolved in the screen from the key). */
  tone: FeedTone;
  /** Primary line. */
  title: string;
  /** Supporting line. */
  body: string;
  /**
   * Relative timestamp shown on EARLIER (informational) cards ("2d ago"). Omitted
   * on actionable TODAY/ATTENTION cards (the .pen shows actions there, not a time).
   */
  timeAgo?: string;
  /**
   * Pending confirmation this card stands for, when it's a confirm/skip card.
   * The screen uses it to call confirmRecurringEntry / skipRecurringEntry.
   */
  pending?: PendingConfirmation;
  /**
   * Deep-link route the whole card taps to (the bucket the item belongs to).
   * Independent of the action buttons; null when the card has no tap target.
   */
  route?: FeedRoute;
  /**
   * dedup_key of the backing log row, when this item maps to one (dismissible
   * alerts + EARLIER history). The screen's Dismiss handler flags this key.
   */
  dedupKey?: string;
  /** Action buttons (left-to-right) shown in the card's action row. */
  actions: FeedAction[];
};

// Marks where the app-update card goes. It carries no copy, because the card reads the live download itself and progress must not rebuild the feed.
export type AppUpdateEntry = { id: 'app-update'; section: 'attention'; filter: 'alerts' };

export type FeedEntry = FeedItem | AppUpdateEntry;

const APP_UPDATE_ENTRY: AppUpdateEntry = { id: 'app-update', section: 'attention', filter: 'alerts' };

export function isAppUpdate(entry: FeedEntry): entry is AppUpdateEntry {
  return entry.id === APP_UPDATE_ENTRY.id;
}

// Icon tone keys — resolved to a concrete color in the screen (some are constant
// brand hues, some theme-flipping). Mirrors the .pen card icon colors.
export type FeedTone = 'accent' | 'red' | 'amber' | 'emerald';

export type NotificationFeed = {
  items: FeedEntry[];
  /** Total actionable count (TODAY + ATTENTION). */
  actionableCount: number;
  /** Unread stored rows (read_at IS NULL) — informational unread total. */
  unreadCount: number;
  /**
   * Dismissible/informational alerts that should be PERSISTED (insert-if-absent).
   * The Center screen reconciles these into the log in an effect, keeping this
   * hook write-free. Each is keyed by a stable per-episode dedup_key.
   */
  toLog: LogNotificationArgs[];
};

// Alert TYPES that render as live NEEDS-ATTENTION cards (vs informational history).
// While their cause holds they own the card, so their log rows are kept OUT of
// EARLIER (shown live or, if dismissed, suppressed) — only once the cause clears
// do they fall through to EARLIER as history.
const DISMISSIBLE_ALERT_TYPES = new Set(['over_budget', 'redistribute_due']);

// Calendar-month cycle key (e.g. "2026-06") for per-episode dedup of the over-budget alert.
// A new month = a fresh, re-alertable episode, so dismissing this month's alert doesn't suppress next month's.
// The redistribute alert keys on its exact cycle-end date instead (useExpenseData), since it is dismissed from several surfaces and must match the cycle precisely.
function cycleKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// Relative "time-ago" for a timestamp ("just now" / "2h ago" / "3d ago"), falling
// back to a "12 Apr" date past a week — mirrors the .pen EARLIER card meta tails.
function timeAgo(date: number | string | Date): string {
  const when = new Date(date);
  if (isNaN(when.getTime())) return '';
  const mins = Math.floor((Date.now() - when.getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return when.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

// Map a pending confirmation's bucket type to the design's filter tag + icon +
// tone + deep-link. Keyed on the ENTRY bucket (template is nullable for a
// template-less after_income_split piggy pending, F-03). Income → payments/accent;
// investment SIP → trending_up/accent; piggy → savings/accent → its detail;
// expense → restaurant/red.
function pendingPresentation(p: PendingConfirmation): {
  filter: FeedFilter;
  icon: string;
  tone: FeedTone;
  route: FeedRoute;
} {
  switch (p.entry.bucketType) {
    case 'income':
      return { filter: 'income', icon: 'payments', tone: 'accent', route: '/income' };
    case 'investment':
      return { filter: 'spend', icon: 'trending_up', tone: 'accent', route: '/invest' };
    case 'piggy':
      // Deep-link to the piggy's own detail, where the contribution is confirmed.
      return {
        filter: 'spend',
        icon: 'savings',
        tone: 'accent',
        route: p.entry.piggyBankId != null ? `/piggy/${p.entry.piggyBankId}` : '/spend',
      };
    case 'expense':
    default:
      return { filter: 'spend', icon: 'restaurant', tone: 'red', route: '/spend' };
  }
}

// Presentation for a stored log row, keyed on its `type`. icon/tone/filter are
// derived (not stored) so the table stays minimal; mirrors the .pen card colors.
function logPresentation(type: string): { filter: FeedFilter; icon: string; tone: FeedTone } {
  switch (type) {
    case 'over_budget':
      return { filter: 'alerts', icon: 'warning', tone: 'amber' };
    case 'redistribute_due':
      return { filter: 'alerts', icon: 'celebration', tone: 'accent' };
    case 'piggy_goal':
      return { filter: 'alerts', icon: 'celebration', tone: 'amber' };
    case 'salary_due':
      return { filter: 'income', icon: 'payments', tone: 'accent' };
    case 'recurring_due':
      return { filter: 'spend', icon: 'event_repeat', tone: 'accent' };
    case 'budget_low':
      return { filter: 'alerts', icon: 'account_balance_wallet', tone: 'red' };
    case 'cycle_nudge':
      return { filter: 'alerts', icon: 'savings', tone: 'accent' };
    default:
      return { filter: 'alerts', icon: 'notifications', tone: 'accent' };
  }
}

export function useNotificationFeed(): NotificationFeed {
  // ── Source 1: pending confirmations (salary / recurring expense / SIP due) ──
  // These are the actionable "TODAY · NEW" cards. usePendingConfirmations also
  // lazily materializes due recurring rows, so opening the center surfaces them.
  const pending = usePendingConfirmations();

  // ── Source 2: Expense bucket alerts (over-budget + leftover-redistribute) ──
  // useExpenseData already derives both signals reactively from the live ledger.
  const expense = useExpenseData();

  // ── Source 3: goal-reached piggies → logged as informational history ──
  const piggy = usePiggyData();

  // ── Source 4: the persisted log (dismiss + read state + EARLIER history) ──
  const log = useNotificationLog();

  // ── Source 5: an app update waiting to be installed or skipped ──
  const hasUpdate = useHasUpdateNotice();

  const cycle = cycleKey();

  const items: FeedEntry[] = [];
  // Alerts to persist (insert-if-absent) — reconciled into the log by the screen.
  const toLog: LogNotificationArgs[] = [];

  // TODAY — one card per pending confirmation, newest occurrence first (the hook
  // already sorts pending by date desc). Income/expense/SIP map to their tags.
  for (const p of pending) {
    const { filter, icon, tone, route } = pendingPresentation(p);
    const verb =
      p.entry.bucketType === 'income'
        ? 'confirm to split into your buckets.'
        : p.entry.bucketType === 'investment'
          ? 'confirm to log this investment.'
          : p.entry.bucketType === 'piggy'
            ? 'confirm to move it from Expense into this goal.'
            : 'tap Confirm to log this expense.';
    items.push({
      id: `pending-${p.entry.id}`,
      section: 'today',
      filter,
      icon,
      tone,
      title: p.entry.description ?? 'Confirmation needed',
      body: `${formatAmount(p.entry.amountPaise)} · ${verb}`,
      pending: p,
      route,
      // Income: both buttons open the editable salary popup (never skip or auto-split from here).
      // Others keep real Skip + one-tap Confirm.
      actions:
        p.entry.bucketType === 'income'
          ? [
              { kind: 'route', label: 'Edit', route: incomeConfirmRoute(p.entry.id) },
              { kind: 'route', label: 'Confirm', route: incomeConfirmRoute(p.entry.id) },
            ]
          : [
              { kind: 'skipPending', label: 'Skip' },
              { kind: 'confirmPending', label: 'Confirm' },
            ],
    });
  }

  // NEEDS ATTENTION — over-budget alert. useExpenseData flags this when the
  // Expense balance is negative. Persisted (so Dismiss sticks) and filtered out
  // here while dismissed for this cycle.
  if (expense.screenState === 'negative' || expense.balancePaise < 0) {
    const dedupKey = `over_budget:${cycle}`;
    const title = 'Your Expense bucket is over its allocation';
    // The balance here is always negative, and the unsigned formatter would show an overspend as a healthy "₹4,750" (QA #10).
    const body = `${formatSignedRupees(expense.balancePaise)} balance · review your spending this cycle.`;
    toLog.push({ type: 'over_budget', title, body, dedupKey, route: '/spend' });
    if (!log.dismissedKeys.has(dedupKey)) {
      items.push({
        id: dedupKey,
        section: 'attention',
        filter: 'alerts',
        icon: 'warning',
        tone: 'amber',
        title,
        body,
        dedupKey,
        actions: [
          { kind: 'dismiss', label: 'Dismiss' },
          { kind: 'route', label: 'View spending', route: '/spend' },
        ],
      });
    }
  }

  // NEEDS ATTENTION — leftover-redistribute due (cycle-end surplus).
  // useExpenseData builds the alert (keyed on the cycle-end date) and owns the per-cycle dismissal, so this card, Home and the Expense tile all read the same redistributeDue.
  // The alert is logged while its cause holds even once dismissed, which keeps the row out of EARLIER until the cycle turns.
  const redistribute = expense.redistributeAlert;
  if (redistribute) {
    toLog.push(redistribute);
    if (expense.redistributeDue) {
      items.push({
        id: redistribute.dedupKey,
        section: 'attention',
        filter: 'alerts',
        icon: 'celebration',
        tone: 'accent',
        title: redistribute.title,
        body: redistribute.body,
        dedupKey: redistribute.dedupKey,
        actions: [
          { kind: 'dismiss', label: 'Keep in Expense' },
          { kind: 'route', label: 'Redistribute', route: '/spend/redistribute' },
        ],
      });
    }
  }

  // NEEDS ATTENTION — the app update, after the money alerts.
  if (hasUpdate) items.push(APP_UPDATE_ENTRY);

  // Goal-reached piggies → persisted as informational history (NOT a live card).
  // Once logged they live in EARLIER (below), surviving across launches and even
  // after the piggy is redeemed.
  for (const { piggy: pg, balance } of piggy.active) {
    if (balance >= pg.goalAmountPaise && pg.goalAmountPaise > 0) {
      toLog.push({
        type: 'piggy_goal',
        title: `${pg.name} piggy is full 🎉`,
        body: `${formatAmount(balance)} saved. Tap Redeem from the Piggy tab when ready.`,
        dedupKey: `piggy_goal:${pg.id}`,
        piggyBankId: pg.id,
      });
    }
  }

  // EARLIER — REAL stored history. Show every log row EXCEPT those whose cause is
  // currently live (a dismissible alert this cycle): those are either shown in
  // NEEDS ATTENTION or suppressed-because-dismissed, never duplicated here. Once
  // the cause clears, the key leaves `liveAlertKeys` and the row appears as history.
  const liveAlertKeys = new Set(
    toLog.filter((a) => DISMISSIBLE_ALERT_TYPES.has(a.type)).map((a) => a.dedupKey),
  );
  for (const row of log.rows) {
    if (liveAlertKeys.has(row.dedupKey)) continue;
    const { filter, icon, tone } = logPresentation(row.type);
    items.push(earlierItemFromRow(row, filter, icon, tone));
  }

  const actionableCount = items.filter(
    (i) => i.section === 'today' || i.section === 'attention',
  ).length;

  return { items, actionableCount, unreadCount: log.unreadCount, toLog };
}

// Build the EARLIER FeedItem for a stored log row. route is a stored string cast
// to FeedRoute (it was a typed route at log time).
function earlierItemFromRow(
  row: NotificationRecord,
  filter: FeedFilter,
  icon: string,
  tone: FeedTone,
): FeedItem {
  return {
    id: `log-${row.id}`,
    section: 'earlier',
    filter,
    icon,
    tone,
    title: row.title,
    body: row.body,
    timeAgo: timeAgo(row.firedAt),
    route: (row.route as FeedRoute | null) ?? undefined,
    dedupKey: row.dedupKey,
    actions: [],
  };
}
