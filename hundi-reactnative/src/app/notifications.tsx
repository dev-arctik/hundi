// src/app/notifications.tsx
// Notification Center — the "/notifications" route the AppBar bell pushes to (the
// RN realization of design/hundi_design.pen frame iydGo). A back AppBar, a filter
// chip row (All / Income / Spend / Alerts), then dated/severity sections of
// notification cards: TODAY · NEW (actionable confirmations), NEEDS ATTENTION
// (over-budget / leftover-redistribute alerts, and an app update), EARLIER (informational, dimmed).
// A "Notification settings" chip footer routes to Settings. The empty state shows
// when nothing matches the active filter.
//
// All items come from useNotificationFeed (live actionable cards MERGED with the
// persisted log — see that file). The screen owns presentation + the confirm/skip/
// route/dismiss handlers, plus two write effects that keep render pure:
//   • RECONCILE — upserts the feed's `toLog` (live dismissible/informational
//     alerts) into the notifications table (insert-if-absent), so Dismiss has a
//     row to flag and EARLIER is real stored history;
//   • MARK READ — clears the unread count when the Center is viewed.
// Confirm/Skip call the same repository paths Home uses; the live query re-renders
// the list automatically once a row resolves.

import { useEffect, useMemo, useState } from 'react';

import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { NotificationCard } from '@/components/NotificationCard';
import { UpdateCard } from '@/components/UpdateCard';
import { uncategorisedBucket } from '@/core/recurringBuckets';
import {
  confirmRecurringEntry,
  dismissNotification,
  entryCategory,
  logNotification,
  markAllNotificationsRead,
  skipRecurringEntry,
} from '@/db';
import { useBucketBalance } from '@/state/useBucketBalance';
import { isAppUpdate, useNotificationFeed } from '@/state/useNotificationFeed';
import type { FeedAction, FeedEntry, FeedFilter, FeedItem, FeedSection, FeedTone } from '@/state/useNotificationFeed';
import { brandGradients, radius, spacing, typography, useShadows, useTheme } from '@/theme';
import { useUpdateNotice } from '@/updates/useUpdateCheck';
import { transferBlockReason } from '@/util/transferGuard';

// The filter chips, left-to-right (the .pen R4nrp filter-row). 'all' is the
// default selected chip; the rest narrow to one FeedFilter tag.
const FILTERS: { key: 'all' | FeedFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'income', label: 'Income' },
  { key: 'spend', label: 'Spend' },
  { key: 'alerts', label: 'Alerts' },
];

// Section render order + eyebrow label + eyebrow tone (the .pen section heads:
// TODAY · NEW accent, NEEDS ATTENTION amber, EARLIER muted).
const SECTIONS: { key: FeedSection; label: string; tone: 'accent' | 'amber' | 'muted' }[] = [
  { key: 'today', label: 'TODAY · NEW', tone: 'accent' },
  { key: 'attention', label: 'NEEDS ATTENTION', tone: 'amber' },
  { key: 'earlier', label: 'EARLIER', tone: 'muted' },
];

// Constant brand hues (mirror the .pen card icon colors — constant across modes,
// like the rest of the brand dots, not the theme-flipping hue tokens).
const RED_TOP = brandGradients.red[0];
const AMBER_TOP = brandGradients.amber[0];
const EMERALD_TOP = brandGradients.emerald[0];

export default function Notifications() {
  const theme = useTheme();
  const shadows = useShadows();
  const insets = useSafeAreaInsets();
  const feed = useNotificationFeed();
  // Live Expense balance — a piggy contribution's one-tap Confirm needs it to know whether Expense can fund it (F-55).
  const expenseBalance = useBucketBalance('expense');

  // Active filter chip — local UI only (the feed itself is unfiltered live data).
  const [filter, setFilter] = useState<'all' | FeedFilter>('all');

  // RECONCILE — persist the live dismissible/informational alerts (insert-if-absent)
  // so Dismiss can flag a row and EARLIER reads from real history. Keyed on the set
  // of dedup_keys so it only re-runs when the live alert set changes (not per render).
  const logSignature = feed.toLog.map((a) => a.dedupKey).join('|');
  useEffect(() => {
    for (const a of feed.toLog) logNotification(a);
    // feed.toLog read fresh inside; logSignature drives re-runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logSignature]);

  // MARK READ — viewing the Center clears unread. Runs on mount and again if new
  // rows arrive while the screen stays open (guarded so the write can't loop).
  useEffect(() => {
    if (feed.unreadCount > 0) markAllNotificationsRead();
  }, [feed.unreadCount]);

  // Resolve a feed item's icon tone key to a concrete color.
  const toneColor = (tone: FeedTone): string => {
    switch (tone) {
      case 'red':
        return RED_TOP;
      case 'amber':
        return AMBER_TOP;
      case 'emerald':
        return EMERALD_TOP;
      case 'accent':
      default:
        return theme.accent;
    }
  };

  // Apply the active filter (All shows everything; otherwise match the item tag).
  const visible = useMemo(
    () => feed.items.filter((i) => filter === 'all' || i.filter === filter),
    [feed.items, filter],
  );

  // Group the visible items by section, preserving the feed's within-section order.
  const bySection = useMemo(() => {
    const map: Record<FeedSection, FeedEntry[]> = { today: [], attention: [], earlier: [] };
    for (const i of visible) map[i.section].push(i);
    return map;
  }, [visible]);

  // Run a card action. Confirm/Skip hit the real repository paths (the live query
  // re-renders the list); route actions deep-link to the relevant bucket.
  const runAction = (item: FeedItem, action: FeedAction) => {
    switch (action.kind) {
      case 'confirmPending': {
        if (!item.pending) break;
        const { entry } = item.pending;
        // A piggy contribution Expense can't fund can't one-tap confirm (the repository rejects it) — open the piggy, whose popup shows why and keeps Skip.
        const piggyBlocked =
          entry.bucketType === 'piggy' && !!transferBlockReason('Expense', Math.abs(entry.amountPaise), expenseBalance);
        // A legacy uncategorised row can't one-tap confirm (the repository
        // rejects it) — send the user to its bucket, whose popup asks for one.
        // Same for an expense with no saved payment method: PAID WITH is required, and its popup asks (F-60).
        const paymentMissing = entry.bucketType === 'expense' && entry.paymentMethod == null;
        if (piggyBlocked || paymentMissing || uncategorisedBucket(entry.bucketType, entryCategory(entry))) {
          if (item.route) router.push(item.route);
        } else {
          confirmRecurringEntry(entry.id);
        }
        break;
      }
      case 'skipPending':
        if (item.pending) skipRecurringEntry(item.pending.entry.id);
        break;
      case 'route':
        router.push(action.route);
        break;
      case 'dismiss':
        // Flag the backing log row dismissed (F-29). useNotificationFeed filters a
        // dismissed alert out of NEEDS ATTENTION while its cause holds, so this now
        // STICKS; once the cause clears the row resurfaces as EARLIER history.
        if (item.dedupKey) dismissNotification(item.dedupKey);
        break;
    }
  };

  const eyebrowColor = (tone: 'accent' | 'amber' | 'muted') =>
    tone === 'accent' ? theme.accent : tone === 'amber' ? AMBER_TOP : theme.textSecondary;

  const hasAny = visible.length > 0;

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      {/* top-wrap — contextual AppBar: back + "Notifications" title (the .pen
          qIvja appbar). No trailing actions (the bell already lives on the tabs). */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title="Notifications" onBack={() => router.back()} />
      </View>

      {/* filter-row — All / Income / Spend / Alerts chips (the .pen R4nrp). The
          selected chip takes the accent gradient (Chip selected). */}
      <View
        style={{
          flexDirection: 'row',
          gap: spacing.s2,
          paddingHorizontal: spacing.s5,
          paddingTop: spacing.s3,
          paddingBottom: spacing.s4,
        }}
      >
        {FILTERS.map((f) => (
          <Chip
            key={f.key}
            label={f.label}
            selected={filter === f.key}
            onPress={() => setFilter(f.key)}
          />
        ))}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: spacing.s5,
          paddingBottom: spacing.s8 + insets.bottom,
          gap: spacing.s6,
        }}
        showsVerticalScrollIndicator={false}
      >
        {hasAny ? (
          <>
            {SECTIONS.map((s) => {
              const sectionItems = bySection[s.key];
              if (sectionItems.length === 0) return null;
              return (
                <View key={s.key} style={{ gap: spacing.s4 }}>
                  {/* section head — eyebrow + count (the .pen zrrH7 head). */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text
                      style={[
                        typography.overline,
                        { color: eyebrowColor(s.tone), letterSpacing: 1.2 },
                      ]}
                    >
                      {s.label}
                    </Text>
                    <Text style={[typography.overline, { color: theme.textSecondary, letterSpacing: 1 }]}>
                      {sectionItems.length}
                    </Text>
                  </View>

                  {/* cards — one NotificationCard per item. EARLIER cards are
                      informational (dimmed flat surface, no actions). */}
                  <View style={{ gap: s.key === 'earlier' ? spacing.s3 : spacing.s4 }}>
                    {sectionItems.map((item) => {
                      if (isAppUpdate(item)) return <UpdateNotice key={item.id} />;
                      const { route } = item;
                      return (
                        <NotificationCard
                          key={item.id}
                          icon={item.icon}
                          iconColor={toneColor(item.tone)}
                          title={item.title}
                          body={item.body}
                          timeAgo={item.timeAgo}
                          dimmed={s.key === 'earlier'}
                          // Tapping the text opens the bucket the item belongs to, when it has one.
                          onPress={route ? () => router.push(route) : undefined}
                          // First action is the ghost dismiss; the last is primary.
                          actions={item.actions.map((a, i) => ({
                            label: a.label,
                            primary: i === item.actions.length - 1,
                            onPress: () => runAction(item, a),
                          }))}
                        />
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </>
        ) : (
          // empty-state — centered icon + copy. Shown when nothing matches the
          // active filter (or the inbox is genuinely clear). Derived from the
          // design's neutral muted treatment (no .pen empty frame exists for
          // iydGo, so this follows the BucketEmptyState caption pattern).
          <View style={{ alignItems: 'center', gap: spacing.s3, paddingVertical: spacing.s8 }}>
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: radius.pill,
                backgroundColor: shadows.insetFill,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="notifications_off" size={32} color={theme.textSecondary} />
            </View>
            <Text style={[typography.h3, { color: theme.textPrimary, textAlign: 'center' }]}>
              You&apos;re all caught up
            </Text>
            <Text
              style={[
                typography.body,
                { color: theme.textSecondary, textAlign: 'center', maxWidth: 260 },
              ]}
            >
              {filter === 'all'
                ? 'No confirmations or alerts right now. New reminders will show up here.'
                : 'Nothing here under this filter — try All.'}
            </Text>
          </View>
        )}

        {/* footer — "Notification settings" chip → Settings (the .pen oIyu0). */}
        <View style={{ alignItems: 'center', paddingTop: spacing.s2 }}>
          <Chip
            label="Notification settings"
            icon="tune"
            onPress={() => router.push('/settings')}
          />
        </View>
      </ScrollView>
    </View>
  );
}

// ── UpdateNotice ────────────────────────────────────────────────────────────
// The app-update card. Its own component so download progress re-renders only this card, not the whole list.
function UpdateNotice() {
  const update = useUpdateNotice();
  if (!update) return null;
  return (
    <UpdateCard
      view={update.view}
      onStart={update.start}
      onCancel={update.cancel}
      onOpenInBrowser={update.openInBrowser}
      onSkip={update.skip}
    />
  );
}
