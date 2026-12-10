// src/app/income/[id]/index.tsx
// Income — Detail (View) (07-income.md §10, design frame sfcTj). Read-only view
// of one confirmed income entry: centered hero (title, green amount, allocation
// date), source pill, recurring/note detail rows, and the split-breakdown card
// listing the 3 sibling rows from the same transaction group. App bar carries
// edit (pencil) + delete (trash) side by side (product decision — no overflow
// menu). Delete opens the eePLx confirm dialog whose body spells out the 3
// sibling recalibrations, then cascade-deletes the whole group.

import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Dialog } from '@/components/Dialog';
import { DetailRow } from '@/components/DetailRow';
import { Divider } from '@/components/Divider';
import { Icon } from '@/components/Icon';
import { deleteAutoSplitGroup, deleteEntryById } from '@/db';
import type { BucketEntry } from '@/db';
import { useIncomeEntry } from '@/state/useIncomeEntry';
import { radius, spacing, typography, useTheme } from '@/theme';
import { formatRupees } from '@/util/money';

const MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// "May 25, 2026" — the hero allocation-date format.
function formatLongDate(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return `${MONTHS_FULL[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

// "25th" — ordinal day for the recurring row copy.
function ordinal(day: number): string {
  const mod10 = day % 10;
  const mod100 = day % 100;
  const suffix =
    mod10 === 1 && mod100 !== 11 ? 'st' : mod10 === 2 && mod100 !== 12 ? 'nd' : mod10 === 3 && mod100 !== 13 ? 'rd' : 'th';
  return `${day}${suffix}`;
}

// Display name for a stored source value — capitalizes legacy lowercase rows
// ('salary' → 'Salary'); category-table values pass through as stored.
function sourceLabel(entry: BucketEntry): string {
  const s = entry.incomeSourceType ?? 'Income';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Bucket hue + glyph per sibling row. Savings uses money_bag in code (the piggy
// 'savings' glyph is reserved for the Piggy Bank feature).
const SPLIT_ROWS: { bucketType: string; label: string; icon: string; hue: 'red' | 'indigo' | 'amber' }[] = [
  { bucketType: 'expense', label: 'Expenses', icon: 'shopping_cart', hue: 'red' },
  { bucketType: 'investment', label: 'Investments', icon: 'trending_up', hue: 'indigo' },
  { bucketType: 'savings', label: 'Savings', icon: 'money_bag', hue: 'amber' },
];

export default function IncomeDetail() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string }>();
  const entryId = Number(params.id);

  const { entry, siblings } = useIncomeEntry(entryId);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Loading, or the entry was just deleted (live query emits before we pop).
  if (!entry) {
    return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  }

  const sibling = (bucketType: string) => siblings.find((e) => e.bucketType === bucketType);

  // eePLx body — spells out all 3 recalibrated buckets (07-income.md §9).
  const deleteBody =
    `${entry.description ?? 'This income'} (${formatRupees(entry.amountPaise)}) will be permanently removed. ` +
    `Expense (${formatRupees(sibling('expense')?.amountPaise ?? 0)}), ` +
    `Savings (${formatRupees(sibling('savings')?.amountPaise ?? 0)}), and ` +
    `Investments (${formatRupees(sibling('investment')?.amountPaise ?? 0)}) will be recalibrated — ` +
    `the split amounts return to your bucket balances. This can't be undone.`;

  const onConfirmDelete = () => {
    setDeleteOpen(false);
    // Cascade-delete the whole group; single-row fallback for legacy entries
    // with no group id (07-income.md §13 edge case 5).
    if (entry.transactionGroupId) deleteAutoSplitGroup(entry.transactionGroupId);
    else deleteEntryById(entry.id);
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      {/* top-wrap — "Income" title + back; edit pencil and trash side by side. */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar
          title="Income"
          onBack={() => router.back()}
          trailingActions={[
            { icon: 'edit', onPress: () => router.push(`/income/${entry.id}/edit`) },
            { icon: 'delete', onPress: () => setDeleteOpen(true) },
          ]}
        />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.s5, gap: spacing.s5, paddingBottom: spacing.s5 + insets.bottom }}
        showsVerticalScrollIndicator={false}
      >
        {/* hero — centered title, green amount, allocation date. */}
        <View style={{ alignItems: 'center', gap: spacing.s2, paddingVertical: spacing.s3 }}>
          <Text style={[typography.h1, { color: theme.textPrimary, textAlign: 'center' }]}>
            {entry.description ?? 'Income'}
          </Text>
          <Text style={[typography.number, { color: theme.emerald, textAlign: 'center' }]}>
            + {formatRupees(entry.amountPaise)}
          </Text>
          <Text style={[typography.caption, { color: theme.textSecondary, textAlign: 'center' }]}>
            allocation on {formatLongDate(entry.date)}
          </Text>
        </View>

        {/* pill-row — source-type inset chip, centered. */}
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.s2 }}>
          <Chip variant="inset" icon="payments" label={sourceLabel(entry)} />
        </View>

        <Divider />

        {/* detail-list — recurring + note rows (each only when present). */}
        <View style={{ gap: spacing.s4 }}>
          {entry.isRecurring ? (
            <DetailRow label="RECURRING" value={`Repeats monthly on the ${ordinal(new Date(entry.date).getDate())}`} />
          ) : null}
          {entry.note ? (
            <DetailRow label="NOTE" value={entry.note} prose />
          ) : null}
        </View>

        {/* split-breakdown-card — the 3 sibling rows from this entry's group. */}
        {siblings.length > 0 ? (
          <Card variant="elevated" padding={spacing.s4} radius={radius.md}>
            <View style={{ gap: spacing.s3 }}>
              <Text style={[typography.overline, { color: theme.textSecondary }]}>
                THIS ENTRY SPLIT INTO
              </Text>
              {SPLIT_ROWS.map((row) => {
                const sib = sibling(row.bucketType);
                if (!sib) return null; // a 0% bucket has no sibling row
                return (
                  // TODO route when bucket detail screens exist — rows stay
                  // inert (chevron kept) until Expense/Savings/Investment
                  // entry-detail screens are built.
                  <View
                    key={row.bucketType}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: spacing.s3,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s2 }}>
                      <Icon name={row.icon} size={18} color={theme[row.hue]} />
                      <Text style={[typography.body, { color: theme.textPrimary, fontFamily: typography.label.fontFamily }]}>
                        {row.label}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s2 }}>
                      <Text style={[typography.caption, { color: theme.emerald, fontFamily: typography.label.fontFamily }]}>
                        + {formatRupees(sib.amountPaise)}
                      </Text>
                      <Icon name="chevron_right" size={20} color={theme.textSecondary} />
                    </View>
                  </View>
                );
              })}
            </View>
          </Card>
        ) : null}
      </ScrollView>

      {/* eePLx — delete confirm: cascade across all 4 linked rows. */}
      <Dialog
        visible={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete this income?"
        body={deleteBody}
        actions={[
          { label: 'Cancel', variant: 'ghost', onPress: () => setDeleteOpen(false) },
          { label: 'Delete', variant: 'danger', onPress: onConfirmDelete },
        ]}
      />
    </View>
  );
}
