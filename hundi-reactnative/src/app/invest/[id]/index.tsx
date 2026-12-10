// src/app/invest/[id]/index.tsx
// Investment — Buy Detail (View) (10-investment.md §3 Screen 5, design frame
// YRxrA). Read-only view of one investment row, presented per kind:
//   spend (deploy) → red − hero, date + type pills, pencil + trash in the bar
//   allocation     → amber + hero, Auto-split pill, locked-amount banner;
//                    pencil only (restricted edit)
//   transfer       → accent hero, transfer pill, "delete & recreate" banner;
//                    trash only → pair-delete dialog (this only / both)
// Appbar mirrors the locked convention: edit pencil + trash side by side.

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
function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return `${d.getDate()} ${MONTHS_FULL[d.getMonth()].slice(0, 3)}, ${d.getFullYear()}`;
}

export default function BuyDetail() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string }>();
  const entryId = Number(params.id);

  // Bucket-agnostic by-id selector (entry + transfer pair).
  const { entry, pairedEntry, isOrphanTransfer, pairLoaded } = useExpenseEntry(entryId);
  // Detail screen — name→icon LOOKUP; include archived so an archived type still
  // resolves its icon on this past buy.
  const investmentTypes = useCategories('investment_type', true);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (!entry) {
    return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  }

  const kind = entry.kind as 'spend' | 'allocation' | 'transfer';
  const isSpend = kind === 'spend';
  const isAllocation = kind === 'allocation';
  const isTransfer = kind === 'transfer';

  // Hero color + signed amount come from the shared entryVisual (kind-driven:
  // allocation green +, transfer amber ±, deploy red −).
  const hero = entryVisual(entry, theme);
  const heroColor = hero.color;
  const heroAmount = hero.label;
  const heroVerb = isSpend ? 'deployed' : isAllocation ? 'allocated' : 'transferred';

  const typeIcon =
    investmentTypes.find((t) => t.name.toLowerCase() === (entry.investmentType ?? '').toLowerCase())
      ?.icon ?? 'trending_up';

  // Y1OYx dialog copy — simple for deploys; pair-aware for transfers.
  const simpleBody =
    `${entry.description ?? 'This investment'} (${formatRupees(entry.amountPaise)}) will be permanently ` +
    `removed. Your Investment bucket will be recalibrated — ${formatRupees(entry.amountPaise)} returns ` +
    `to your balance. This can't be undone.`;
  // Transfers always delete BOTH sides — a half-deleted ± pair would
  // create/destroy money (2026-07 fix; "This only" removed).
  // Only claim "both sides" when a pair actually exists (orphans hide Delete).
  const pairBody = pairedEntry
    ? `This is a transfer — both sides (this entry and its pair in ${pairedEntry.bucketType}) will be ` +
      `removed together, so your buckets stay balanced. This can't be undone.`
    : `This transfer will be permanently removed. This can't be undone.`;

  const onDeleteSingle = () => {
    setDeleteOpen(false);
    deleteEntryById(entry.id);
    router.back();
  };
  const onDeleteBoth = () => {
    setDeleteOpen(false);
    if (entry.transferId) deleteTransferPair(entry.transferId);
    router.back();
  };

  const trailingActions = [
    ...(!isTransfer ? [{ icon: 'edit', onPress: () => router.push(`/invest/${entry.id}/edit`) }] : []),
    // Wait for the pair query before offering Delete, so an orphan never flashes a tappable trash.
    ...(!isAllocation && pairLoaded && !isOrphanTransfer ? [{ icon: 'delete', onPress: () => setDeleteOpen(true) }] : []),
  ];

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title="Investment" onBack={() => router.back()} trailingActions={trailingActions} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.s5, gap: spacing.s5, paddingBottom: spacing.s5 + insets.bottom }}
        showsVerticalScrollIndicator={false}
      >
        {/* hero — centered title, kind-colored amount, verb + long date. */}
        <View style={{ alignItems: 'center', gap: spacing.s2, paddingVertical: spacing.s3 }}>
          <Text style={[typography.h1, { color: theme.textPrimary, textAlign: 'center' }]}>
            {entry.description ?? 'Investment'}
          </Text>
          <Text style={[typography.number, { color: heroColor, textAlign: 'center' }]}>{heroAmount}</Text>
          <Text style={[typography.caption, { color: theme.textSecondary, textAlign: 'center' }]}>
            {heroVerb} on {formatLongDate(entry.date)}
          </Text>
        </View>

        {/* pill-row — date + type chips (the .pen YRxrA pair). */}
        <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: spacing.s2 }}>
          <Chip variant="inset" icon="calendar_today" label={formatShortDate(entry.date)} />
          {isSpend && entry.investmentType ? (
            <Chip variant="inset" icon={typeIcon} label={entry.investmentType} />
          ) : null}
          {isAllocation ? <Chip variant="inset" icon="call_split" label="Auto-split" /> : null}
          {isTransfer ? (
            <Chip
              variant="inset"
              icon="swap_horiz"
              label={pairedEntry ? `Pair: ${pairedEntry.bucketType}` : 'Transfer'}
            />
          ) : null}
        </View>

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

        {/* detail-list — recurring (SIP) + note rows. */}
        <View style={{ gap: spacing.s4 }}>
          <DetailRow
            label="RECURRING"
            value={entry.isRecurring ? `SIP · repeats monthly on the ${new Date(entry.date).getDate()}` : 'Off'}
          />
          {entry.note ? (
            <DetailRow label="NOTE" value={entry.note} prose />
          ) : null}
        </View>
      </ScrollView>

      {/* Y1OYx — delete confirm; transfers always remove the whole ± pair. */}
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
          title="Delete this investment?"
          body={simpleBody}
          actions={[
            { label: 'Cancel', variant: 'ghost', onPress: () => setDeleteOpen(false) },
            { label: 'Delete', variant: 'danger', onPress: onDeleteSingle },
          ]}
        />
      )}
    </View>
  );
}
