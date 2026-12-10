// src/app/settings/recurrings/index.tsx
// Settings — Manage Recurrings (list). Mirrors design/hundi_design.pen frame
// MdpFU. Lists every recurring_template grouped by bucket (INCOME → EXPENSES →
// INVESTMENTS → PIGGY BANKS), each group a raised card of rows. A row shows the
// template title, its "Monthly · Nth" schedule (amber "Paused · …" when paused),
// and the amount (muted when paused). The appbar "+" opens the New Recurring
// picker (n0Ag4e) to choose a bucket, then routes into the parametrized
// add/edit screen. Tapping a row edits that template.
//
// Piggy templates are OWNED by the Piggy feature (syncPiggyTemplate keeps exactly
// one active template per specific_date piggy), so the PIGGY group is read-only
// here: rows route to the piggy's own Edit screen, and the "+" picker's Piggy
// option routes to /piggy/create — NOT the generic recurring editor. Income /
// expense / investment are pure template CRUD on this screen.

import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { BottomSheet } from '@/components/BottomSheet';
import { Icon } from '@/components/Icon';
import { ListItem } from '@/components/ListItem';
import { SettingsGroup } from '@/components/SettingsGroup';
import { ordinal } from '@/core/date';
import type { RecurringTemplate } from '@/db';
import {
  RECURRING_BUCKETS,
  type RecurringBucketKey,
  bucketMeta,
} from '@/core/recurringBuckets';
import { useGroupedRecurringTemplates } from '@/state/useRecurringIncomeTotal';
import { brandGradients, spacing, typography, useTheme } from '@/theme';
import { formatRupees } from '@/util/money';

// Constant amber top-stop (#F59E0B) — the .pen's $amber-top for "Paused" copy
// (NOT theme.amber, which flips per mode), mirroring how ListItem styles paused.
const AMBER_TOP = brandGradients.amber[0];

export default function ManageRecurrings() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const groups = useGroupedRecurringTemplates();
  const [pickerOpen, setPickerOpen] = useState(false);

  const total =
    groups.income.length + groups.expense.length + groups.investment.length + groups.piggy.length;

  // Route a tapped row to the right editor: piggy → the piggy's own Edit screen
  // (ZewoL), which already edits the recurring template via updatePiggyBank →
  // syncPiggyTemplate (no dedicated settings editor); others → the parametrized
  // recurring editor keyed by template id.
  const openTemplate = (t: RecurringTemplate, bucket: RecurringBucketKey) => {
    if (bucket === 'piggy') {
      if (t.piggyBankId != null) router.push(`/piggy/${t.piggyBankId}/edit`);
      return;
    }
    router.push(`/settings/recurrings/edit?bucket=${bucket}&id=${t.id}`);
  };

  // Pick a bucket in the New Recurring sheet → route into the add flow.
  const onPickBucket = (bucket: RecurringBucketKey) => {
    setPickerOpen(false);
    if (bucket === 'piggy') {
      router.push('/piggy/create');
      return;
    }
    router.push(`/settings/recurrings/edit?bucket=${bucket}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      {/* top-wrap — contextual AppBar: back + "Recurring Items" + add action. */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar
          title="Recurring Items"
          onBack={() => router.back()}
          trailingActions={[{ icon: 'add', onPress: () => setPickerOpen(true) }]}
        />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.s5, paddingBottom: spacing.s5 + insets.bottom, gap: spacing.s5 }}
        showsVerticalScrollIndicator={false}
      >
        {total === 0 ? (
          // Inline empty block — the .pen MdpFU is always populated; this is a
          // graceful zero-state (centered icon + explainer) for a fresh install.
          <View style={{ alignItems: 'center', gap: spacing.s3, paddingVertical: spacing.s8, paddingHorizontal: spacing.s4 }}>
            <Icon name="event_repeat" size={40} color={theme.accent} />
            <Text style={[typography.h4, { color: theme.textPrimary, textAlign: 'center' }]}>
              No recurring items yet
            </Text>
            <Text style={[typography.body, { color: theme.textSecondary, textAlign: 'center' }]}>
              Tap + to set up a salary, a recurring bill, or a SIP — Hundi reminds you to confirm it each month.
            </Text>
          </View>
        ) : (
          RECURRING_BUCKETS.map((bucket) => {
            const items = groups[bucket];
            if (items.length === 0) return null;
            const meta = bucketMeta(bucket, theme);
            return (
              <SettingsGroup key={bucket} label={meta.label}>
                {items.map((t) => {
                  const paused = !t.isActive;
                  // The salary template (F-89) says so in its schedule line; no new component needed.
                  const schedule = `Monthly · ${ordinal(t.scheduledDay)}${t.isSalary ? ' · Your salary' : ''}`;
                  return (
                    <ListItem
                      key={t.id}
                      icon={meta.icon}
                      iconColor={paused ? theme.textSecondary : meta.color}
                      headline={t.description}
                      supporting={paused ? `Paused · ${schedule}` : schedule}
                      supportingColor={paused ? AMBER_TOP : undefined}
                      trailing={formatRupees(t.defaultAmountPaise)}
                      trailingColor={paused ? theme.textSecondary : theme.textPrimary}
                      onPress={() => openTemplate(t, bucket)}
                    />
                  );
                })}
              </SettingsGroup>
            );
          })
        )}
      </ScrollView>

      {/* n0Ag4e — New Recurring picker: choose a bucket to repeat. */}
      <BottomSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="New recurring"
        subtitle="Pick what repeats"
      >
        <View style={{ gap: spacing.s2 }}>
          {RECURRING_BUCKETS.map((bucket) => {
            const meta = bucketMeta(bucket, theme);
            return (
              <ListItem
                key={bucket}
                icon={meta.icon}
                iconColor={meta.color}
                headline={meta.pickerTitle}
                supporting={meta.pickerHint}
                chevron
                onPress={() => onPickBucket(bucket)}
              />
            );
          })}
        </View>
      </BottomSheet>
    </View>
  );
}
