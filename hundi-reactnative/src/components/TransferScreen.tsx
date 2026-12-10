// src/components/TransferScreen.tsx
// Shared main-bucket transfer screen — the .pen New Transfer frames c7R8RX
// (Expense →) and vX2Dy (Savings →) are one layout parametrized by source:
// from-card with the live balance, editable amount, destination chips, live
// AFTER TRANSFER preview, note, dynamic-label CTA, and the discard guard.
// Transfers SHIFT Allocated (re-planning, not spending) and are BLOCKED when
// the source is ≤ 0 or the amount exceeds its balance (product decision — the
// planning docs' warn-but-allow is overridden; flagged in the build reports).

import { useState } from 'react';
import { Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { addTransfer } from '@/db';
import type { TransferBucket } from '@/db';
import { useBucketBalance } from '@/state/useBucketBalance';
import { useDiscardGuard } from '@/core/useDiscardGuard';
import { radius, spacing, typography, useShadows, useTheme } from '@/theme';
import { formatRupees, formatSignedRupees, getMoneyPrefix } from '@/util/money';
import { MONEY_KEYBOARD, formatMoneyInput, parseMoneyInput } from '@/util/moneyInput';
import { transferBlockReason } from '@/util/transferGuard';

import { AppBar } from './AppBar';
import { Button } from './Button';
import { Card } from './Card';
import { Chip } from './Chip';
import { DiscardDialog } from './DiscardDialog';
import { Icon } from './Icon';
import { TextField } from './TextField';

export type TransferDestinationOption = { key: TransferBucket; label: string; icon: string };

type TransferScreenProps = {
  fromBucket: TransferBucket;
  fromLabel: string;
  /** Material Symbols Rounded glyph for the from-card tile. */
  fromIcon: string;
  destinations: TransferDestinationOption[];
  notePlaceholder: string;
};

export function TransferScreen({
  fromBucket,
  fromLabel,
  fromIcon,
  destinations,
  notePlaceholder,
}: TransferScreenProps) {
  const theme = useTheme();
  const shadows = useShadows();
  const insets = useSafeAreaInsets();

  // Live balances: the source plus every offered destination.
  const expenseBalance = useBucketBalance('expense');
  const savingsBalance = useBucketBalance('savings');
  const investmentBalance = useBucketBalance('investment');
  const balanceOf = (b: TransferBucket) =>
    b === 'expense' ? expenseBalance : b === 'savings' ? savingsBalance : investmentBalance;

  const [amountText, setAmountText] = useState('');
  const [dest, setDest] = useState<TransferBucket>(destinations[0].key);
  const [note, setNote] = useState('');

  const dirty = amountText !== '' || note !== '';
  const guard = useDiscardGuard(dirty);

  const sourceBalance = balanceOf(fromBucket);
  const amountPaise = parseMoneyInput(amountText) ?? 0;
  const destLabel = destinations.find((d) => d.key === dest)?.label ?? '';

  // BLOCKED over balance — re-planning can't drive the source negative (shared rule, util/transferGuard).
  const block = transferBlockReason(fromLabel, amountPaise, sourceBalance);
  const isValid = amountPaise > 0 && !block;

  const onSubmit = () => {
    if (!isValid) return;
    addTransfer({ fromBucket, toBucket: dest, amountPaise, note: note.trim() || null });
    guard.allowLeave();
    router.back();
  };

  // AFTER TRANSFER preview column (post-move balance + signed delta).
  const previewCol = (label: string, balance: number, delta: number, alignEnd = false) => (
    <View style={{ flex: 1, gap: 2, alignItems: alignEnd ? 'flex-end' : 'flex-start' }}>
      <Text style={[typography.caption, { color: theme.textSecondary, fontFamily: typography.label.fontFamily }]}>
        {label}
      </Text>
      <Text style={[typography.label, { color: theme.textPrimary }]}>{formatSignedRupees(balance + delta)}</Text>
      <Text
        style={[
          typography.caption,
          { color: delta < 0 ? theme.amber : theme.accent, fontFamily: typography.label.fontFamily },
        ]}
      >
        {delta < 0 ? `− ${formatRupees(delta)}` : `+ ${formatRupees(delta)}`}
      </Text>
    </View>
  );

  return (
    <KeyboardAwareScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: spacing.s5 + insets.bottom }}
      keyboardShouldPersistTaps="handled"
      bottomOffset={spacing.s5}
    >
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title="New transfer" onBack={() => router.back()} />
      </View>

      <View style={{ padding: spacing.s5, gap: spacing.s4 }}>
        {/* from-card — source bucket + live available figure. */}
        <Card variant="elevated" padding={spacing.s4} radius={radius.md}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s3 }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: radius.sm,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: theme.background,
                boxShadow: shadows.insetSm,
              }}
            >
              <Icon name={fromIcon} size={22} color={theme.accent} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[typography.meta, { color: theme.textSecondary }]}>FROM</Text>
              <Text style={[typography.body, { color: theme.textPrimary, fontFamily: typography.label.fontFamily }]}>
                {fromLabel}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 2 }}>
              <Text style={[typography.meta, { color: theme.textSecondary }]}>AVAILABLE</Text>
              <Text
                style={[
                  typography.body,
                  {
                    color: sourceBalance < 0 ? theme.red : theme.accent,
                    fontFamily: typography.label.fontFamily,
                  },
                ]}
              >
                {formatSignedRupees(sourceBalance)}
              </Text>
            </View>
          </View>
        </Card>

        <TextField
          label="AMOUNT TO TRANSFER"
          prefix={getMoneyPrefix()}
          placeholder="Enter amount"
          value={amountText}
          // Live Indian-comma grouping + up to 2 decimals — the user sees "80,000.50" as they type.
          onChangeText={(text) => setAmountText((prev) => formatMoneyInput(text, prev))}
          keyboardType={MONEY_KEYBOARD}
          error={block?.kind === 'exceeds' ? block.message : undefined}
        />

        {/* to-group — destination chips. */}
        <View style={{ gap: spacing.s2 }}>
          <Text style={[typography.overline, { color: theme.textSecondary }]}>TRANSFER TO</Text>
          <View style={{ flexDirection: 'row', gap: spacing.s2 }}>
            {destinations.map((d) => (
              <Chip
                key={d.key}
                label={d.label}
                icon={dest === d.key ? d.icon : undefined}
                selected={dest === d.key}
                onPress={() => setDest(d.key)}
              />
            ))}
          </View>
        </View>

        {/* impact-banner — live AFTER TRANSFER preview. */}
        <Card variant="elevated" padding={spacing.s4} radius={radius.md}>
          <View style={{ gap: spacing.s3 }}>
            <Text style={[typography.meta, { color: theme.textSecondary }]}>AFTER TRANSFER</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s3 }}>
              {previewCol(fromLabel, sourceBalance, -amountPaise)}
              <Icon name="arrow_forward" size={20} color={theme.accent} />
              {previewCol(destLabel, balanceOf(dest), amountPaise, true)}
            </View>
            {block?.kind === 'nonPositive' ? (
              <Text style={[typography.caption, { color: theme.red }]}>{block.message}</Text>
            ) : null}
          </View>
        </Card>

        <TextField
          label="NOTE (OPTIONAL)"
          placeholder={notePlaceholder}
          value={note}
          onChangeText={setNote}
          multiline
        />

        <Button
          label={amountPaise > 0 ? `Transfer ${formatRupees(amountPaise)} to ${destLabel}` : 'Transfer'}
          variant="primary"
          size="lg"
          disabled={!isValid}
          onPress={onSubmit}
        />
      </View>

      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard this transfer?"
        body="This transfer hasn't been made yet. Your details will be lost."
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </KeyboardAwareScrollView>
  );
}
