// src/app/spend/[id]/index.tsx
// Expense — Detail (View) (08-expense.md §7, design frame Qsk8N). Read-only
// view of one expense row, presented per kind:
//   spend      → red − hero, category + payment pills, edit + delete in the bar
//   allocation → amber + hero, Auto-split pill, "amount owned by the income
//                split" banner; pencil only (restricted edit) — NO delete (the
//                income event owns the group cascade)
//   transfer   → accent hero, destination pill, "delete & recreate" banner;
//                trash only → pair-delete dialog (Delete this only / both),
//                with the piggy-funded warning when the pair credits a piggy
// Appbar mirrors the Income convention: edit pencil + trash side by side.

import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { Banner } from '@/components/Banner';
import { Chip } from '@/components/Chip';
import { Dialog } from '@/components/Dialog';
import { DetailRow } from '@/components/DetailRow';
import { Divider } from '@/components/Divider';
import { deleteEntryById, deleteTransferPair } from '@/db';
import { useCategories } from '@/state/useCategories';
import { useExpenseEntry } from '@/state/useExpenseEntry';
import { spacing, typography, useTheme } from '@/theme';
import { formatRupees } from '@/util/money';
import { entryVisual } from '@/util/entryVisual';

const MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
function formatLongDate(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return `${MONTHS_FULL[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

export default function ExpenseDetail() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string }>();
  const entryId = Number(params.id);

  const { entry, pairedEntry, pairedPiggy, isOrphanTransfer, pairLoaded } = useExpenseEntry(entryId);
  // Detail screen — name→icon LOOKUPS for this entry; include archived so an
  // archived category/method still resolves its icon.
  const expenseCategories = useCategories('expense', true);
  const paymentMethods = useCategories('payment_method', true);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (!entry) {
    return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  }

  const kind = entry.kind as 'spend' | 'allocation' | 'transfer';
  const isSpend = kind === 'spend';
  const isAllocation = kind === 'allocation';
  const isTransfer = kind === 'transfer';

  // Hero color + signed amount come from the shared entryVisual (kind-driven:
  // allocation green +, transfer amber ±, spend red −).
  const hero = entryVisual(entry, theme);
  const heroColor = hero.color;
  const heroAmount = hero.label;
  const heroVerb = isSpend ? 'spent' : isAllocation ? 'allocated' : 'transferred';

  const findIcon = (list: { name: string; icon: string }[], name: string | null) =>
    list.find((c) => c.name.toLowerCase() === (name ?? '').toLowerCase())?.icon;

  // K0SI6 dialog copy — simple for spends; pair-aware for transfers.
  const simpleBody =
    `${entry.description ?? 'This expense'} (${formatRupees(entry.amountPaise)}) will be permanently ` +
    `removed. Your expense bucket will be recalibrated — ${formatRupees(entry.amountPaise)} returns ` +
    `to available. This can't be undone.`;
  // A transfer is ONE event stored as a ± pair — deleting always removes BOTH
  // sides (a half-deleted pair would create/destroy money and break the
  // Σ Allocated invariant; there is no valid "delete one side" story).
  const pairBody = pairedPiggy
    ? `This entry funded ${pairedPiggy.name}. Deleting the transfer reduces ${pairedPiggy.name}'s ` +
      `balance by ${formatRupees(Math.abs(entry.amountPaise))} and returns it to Expense. Both sides ` +
      `are removed together. This can't be undone.`
    : pairedEntry
      ? `This is a transfer — both sides (this entry and its pair in ${pairedEntry.bucketType}) will be ` +
        `removed together, so your buckets stay balanced. This can't be undone.`
      : `This transfer will be permanently removed. This can't be undone.`;

  const onDeleteSimple = () => {
    setDeleteOpen(false);
    deleteEntryById(entry.id);
    router.back();
  };
  const onDeleteBoth = () => {
    setDeleteOpen(false);
    if (entry.transferId) deleteTransferPair(entry.transferId);
    router.back();
  };

  // Appbar actions per kind: spend = pencil + trash; allocation = pencil only
  // (group delete lives on the income event); transfer = trash only.
  // An orphan transfer (its piggy was deleted) is locked history — no actions.
  const trailingActions = [
    ...(!isTransfer ? [{ icon: 'edit', onPress: () => router.push(`/spend/${entry.id}/edit`) }] : []),
    // Wait for the pair query before offering Delete, so an orphan never flashes a tappable trash.
    ...(!isAllocation && pairLoaded && !isOrphanTransfer ? [{ icon: 'delete', onPress: () => setDeleteOpen(true) }] : []),
  ];

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title="Expense" onBack={() => router.back()} trailingActions={trailingActions} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.s5, gap: spacing.s5, paddingBottom: spacing.s5 + insets.bottom }}
        showsVerticalScrollIndicator={false}
      >
        {/* hero — centered title, kind-colored amount, verb + long date. */}
        <View style={{ alignItems: 'center', gap: spacing.s2, paddingVertical: spacing.s3 }}>
          <Text style={[typography.h1, { color: theme.textPrimary, textAlign: 'center' }]}>
            {entry.description ?? 'Expense'}
          </Text>
          <Text style={[typography.number, { color: heroColor, textAlign: 'center' }]}>{heroAmount}</Text>
          <Text style={[typography.caption, { color: theme.textSecondary, textAlign: 'center' }]}>
            {heroVerb} on {formatLongDate(entry.date)}
          </Text>
        </View>

        {/* pill-row — kind-specific context chips. */}
        <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: spacing.s2 }}>
          {isSpend && entry.expenseCategory ? (
            <Chip
              variant="inset"
              icon={findIcon(expenseCategories, entry.expenseCategory) ?? 'shopping_cart'}
              label={entry.expenseCategory}
            />
          ) : null}
          {isSpend && entry.paymentMethod ? (
            <Chip
              variant="inset"
              icon={findIcon(paymentMethods, entry.paymentMethod) ?? 'account_balance_wallet'}
              label={entry.paymentMethod}
            />
          ) : null}
          {isAllocation ? <Chip variant="inset" icon="call_split" label="Auto-split" /> : null}
          {isTransfer ? (
            <Chip
              variant="inset"
              icon="swap_horiz"
              label={pairedPiggy ? `To ${pairedPiggy.name}` : pairedEntry ? `Pair: ${pairedEntry.bucketType}` : 'Transfer'}
            />
          ) : null}
        </View>

        {/* Kind-specific explainer banners. */}
        {isAllocation ? (
          <Banner
            variant="info"
            title="Set by your income split"
            body="This amount comes from an income auto-split. To change it, edit the income entry — it re-splits all linked buckets."
          />
        ) : null}
        {isTransfer && isOrphanTransfer ? (
          <Banner
            variant="info"
            icon="lock"
            title="Part of a deleted piggy"
            body="Its piggy was deleted, so this transfer is kept as history and can't be removed."
          />
        ) : isTransfer ? (
          <Banner
            variant="info"
            icon="swap_horiz"
            title="Transfer entry"
            body="Transfer amounts can't be edited. To change it, delete the pair and create a new transfer."
          />
        ) : null}

        <Divider />

        {/* detail-list — recurring + note rows (when present). */}
        <View style={{ gap: spacing.s4 }}>
          <DetailRow
            label="RECURRING"
            value={entry.isRecurring ? `Repeats monthly on the ${new Date(entry.date).getDate()}` : 'Off'}
          />
          {entry.note ? (
            <DetailRow label="NOTE" value={entry.note} prose />
          ) : null}
        </View>
      </ScrollView>

      {/* K0SI6 — delete confirm. Transfers ALWAYS delete the whole ± pair
          ("This only" removed 2026-07 — half-deleting corrupted balances). */}
      {isTransfer ? (
        <Dialog
          visible={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          title="Delete this transfer?"
          body={pairBody}
          actions={[
            { label: 'Cancel', variant: 'ghost', onPress: () => setDeleteOpen(false) },
            { label: 'Delete transfer', variant: 'danger', onPress: onDeleteBoth },
          ]}
        />
      ) : (
        <Dialog
          visible={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          title="Delete this expense?"
          body={simpleBody}
          actions={[
            { label: 'Cancel', variant: 'ghost', onPress: () => setDeleteOpen(false) },
            { label: 'Delete', variant: 'danger', onPress: onDeleteSimple },
          ]}
        />
      )}
    </View>
  );
}
