// src/app/spend/redistribute.tsx
// Expense — Leftover Redistribute (08-expense.md §10, design frame DneUi). The
// cycle-end action reached from the Expense tab's ACTION REQUIRED tile: an
// accent celebration hero ("You saved ₹X"), one DestinationAmountCard for
// Savings, Investment, and each active piggy, a live summary card (moved out /
// into goals / free in Expense), then "Redistribute ₹X" + ghost "Keep all in
// Expense". The total is BLOCKED above the available leftover (consistent with
// the transfer-block decision; the doc said warn-but-allow — flagged in the
// report). Piggy moves are paired transfers that do NOT shift Allocated.
// Any route can land here (Expense tile, notification feed, the cycle_nudge push), so with no leftover (Expense ≤ 0) the screen swaps the form for a blocked Banner + a way back.
// Both "Keep all in Expense" and a real redistribute settle this cycle's prompt: they dismiss its alert, hiding it on Home, the Expense tab and the Center until the next cycle.

import { useState } from 'react';
import { Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { DestinationAmountCard } from '@/components/DestinationAmountCard';
import { DiscardDialog } from '@/components/DiscardDialog';
import { Icon } from '@/components/Icon';
import { useDiscardGuard } from '@/core/useDiscardGuard';
import { dismissAlert, redistributeLeftover } from '@/db';
import type { RedistributeDestination } from '@/db';
import { useBucketBalance, useBucketBalanceState } from '@/state/useBucketBalance';
import { useExpenseData } from '@/state/useExpenseData';
import { usePiggyData } from '@/state/usePiggyData';
import { radius, spacing, typography, useTheme, white, whiteSoft } from '@/theme';
import { formatRupees, formatSignedRupees } from '@/util/money';
import { parseMoneyInput } from '@/util/moneyInput';
import { transferBlockReason } from '@/util/transferGuard';

// An empty / invalid destination field contributes 0 paise.
const toPaise = (text: string) => parseMoneyInput(text) ?? 0;

export default function RedistributeLeftover() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const { balancePaise: expenseBalance, loaded: expenseLoaded } = useBucketBalanceState('expense');
  const savingsBalance = useBucketBalance('savings');
  const investmentBalance = useBucketBalance('investment');
  const piggies = usePiggyData().active;
  // This cycle's redistribute alert (null outside the cycle-end window, e.g. opened early from the tile's deep link).
  const { redistributeAlert } = useExpenseData();
  const settleCyclePrompt = () => {
    if (redistributeAlert) dismissAlert(redistributeAlert);
  };

  const [savingsText, setSavingsText] = useState('');
  const [investmentText, setInvestmentText] = useState('');
  // Per-piggy amount texts, keyed by piggy id.
  const [piggyTexts, setPiggyTexts] = useState<Record<number, string>>({});

  // Judge "no leftover" ONCE, on the first balance result: a full redistribute drops Expense to 0, which must not swap in the blocked state mid-exit.
  // A later drop is still safe — `exceeds` below disables the CTA and the repo refuses (assertExpenseCanFund).
  const [openedWithoutLeftover, setOpenedWithoutLeftover] = useState<boolean | null>(null);
  if (expenseLoaded && openedWithoutLeftover === null) {
    setOpenedWithoutLeftover(!!transferBlockReason('Expense', 0, expenseBalance));
  }

  const dirty =
    savingsText !== '' || investmentText !== '' || Object.values(piggyTexts).some((t) => t !== '');
  const guard = useDiscardGuard(dirty);

  const savingsPaise = toPaise(savingsText);
  const investmentPaise = toPaise(investmentText);
  const piggyPaise = piggies.map(({ piggy }) => ({ piggy, amount: toPaise(piggyTexts[piggy.id] ?? '') }));
  const piggyTotal = piggyPaise.reduce((sum, p) => sum + p.amount, 0);

  // "Moved out" = leaves Expense's balance (main-bucket + piggy alike);
  // "Into goals" stays inside Expense's ALLOCATED view (piggies don't shift it).
  const movedOut = savingsPaise + investmentPaise;
  const total = movedOut + piggyTotal;
  const freeAfter = expenseBalance - total;
  const exceeds = total > expenseBalance;
  const isValid = total > 0 && !exceeds;

  const onRedistribute = () => {
    if (!isValid) return;
    const destinations: RedistributeDestination[] = [
      { kind: 'savings', amountPaise: savingsPaise },
      { kind: 'investment', amountPaise: investmentPaise },
      ...piggyPaise.map((p) => ({ kind: 'piggy' as const, piggyBankId: p.piggy.id, amountPaise: p.amount })),
    ];
    redistributeLeftover(destinations);
    // A partial move leaves a positive balance, so dismiss too: the user has answered this cycle's prompt.
    settleCyclePrompt();
    guard.allowLeave();
    router.back();
  };

  const summaryRow = (label: string, value: string, valueColor: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text style={[typography.caption, { color: theme.textSecondary }]}>{label}</Text>
      <Text style={[typography.body, { color: valueColor, fontFamily: typography.label.fontFamily }]}>
        {value}
      </Text>
    </View>
  );

  // Wait for the first balance result so neither the form nor the blocked state flashes on the loading 0.
  if (openedWithoutLeftover === null) {
    return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  }

  // No leftover → nothing to redistribute; the shared transfer rule (rule 9) supplies the reason so the copy matches every other blocked transfer.
  if (openedWithoutLeftover) {
    const reason = transferBlockReason('Expense', 0, expenseBalance)?.message ?? '';
    // A notification can cold-start the app straight onto this screen with nothing behind it, so back falls through to the Expense tab.
    const leave = () => (router.canGoBack() ? router.back() : router.replace('/spend'));
    return (
      <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
        <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
          <AppBar title="Redistribute leftover" onBack={leave} />
        </View>
        <View style={{ padding: spacing.s5, gap: spacing.s4 }}>
          <Banner
            variant="info"
            icon="block"
            title="No leftover to redistribute"
            body={`Your Expense bucket is at ${formatSignedRupees(expenseBalance)}. ${reason}`.trim()}
          />
          {/* dismissTo falls back to replace, so this works even when a notification cold-started the app straight onto this screen. */}
          <Button label="Back to Expense" variant="secondary" size="lg" onPress={() => router.dismissTo('/spend')} />
        </View>
      </View>
    );
  }

  return (
    <KeyboardAwareScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: spacing.s5 + insets.bottom }}
      keyboardShouldPersistTaps="handled"
      bottomOffset={spacing.s5}
    >
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title="Redistribute leftover" onBack={() => router.back()} />
      </View>

      <View style={{ padding: spacing.s5, gap: spacing.s4 }}>
        {/* hero-saved — accent celebration card (the .pen TEfGN override). */}
        <Card variant="accent" padding={spacing.s5} radius={radius.md}>
          <View style={{ alignItems: 'center', gap: spacing.s3 }}>
            <Icon name="celebration" size={56} color={white} />
            <Text style={[typography.h2, { color: white, textAlign: 'center' }]}>
              You saved {formatRupees(expenseBalance)}
            </Text>
            <Text style={[typography.body, { color: whiteSoft, textAlign: 'center' }]}>
              You underspent your Expense budget this cycle. Distribute it to Savings, Investments, or
              a Piggy before your next salary — or keep it for next month.
            </Text>
          </View>
        </Card>

        <Text style={[typography.overline, { color: theme.textSecondary }]}>DISTRIBUTE TO</Text>

        <DestinationAmountCard
          icon="money_bag"
          iconColor={theme.amber}
          name="To Savings"
          subtitle={`Current Balance ${formatSignedRupees(savingsBalance)}`}
          amountText={savingsText}
          onChangeAmount={setSavingsText}
          helper={savingsPaise > 0 ? `New balance ${formatSignedRupees(savingsBalance + savingsPaise)}` : undefined}
        />
        <DestinationAmountCard
          icon="trending_up"
          iconColor={theme.indigo}
          name="To Investment"
          subtitle={`Current Balance ${formatSignedRupees(investmentBalance)}`}
          amountText={investmentText}
          onChangeAmount={setInvestmentText}
          helper={
            investmentPaise > 0 ? `New balance ${formatSignedRupees(investmentBalance + investmentPaise)}` : undefined
          }
        />

        {piggies.length > 0 ? (
          <>
            <Text style={[typography.overline, { color: theme.textSecondary }]}>
              HOW ABOUT SOME IN PIGGY?
            </Text>
            {piggyPaise.map(({ piggy, amount }) => {
              const balance = piggies.find((p) => p.piggy.id === piggy.id)?.balance ?? 0;
              const toGo = Math.max(piggy.goalAmountPaise - balance - amount, 0);
              return (
                <DestinationAmountCard
                  key={piggy.id}
                  icon={piggy.icon}
                  iconColor={theme.amber}
                  name={piggy.name}
                  subtitle={`${formatRupees(balance)} of ${formatRupees(piggy.goalAmountPaise)} saved`}
                  amountText={piggyTexts[piggy.id] ?? ''}
                  onChangeAmount={(text) => setPiggyTexts((t) => ({ ...t, [piggy.id]: text }))}
                  helper={
                    amount > 0
                      ? `New total ${formatRupees(balance + amount)} · ${formatRupees(toGo)} to go`
                      : undefined
                  }
                />
              );
            })}
          </>
        ) : null}

        {/* summary-card — live totals; red free-line when over the leftover. */}
        <Card variant="elevated" padding={spacing.s4} radius={radius.md}>
          <View style={{ gap: spacing.s3 }}>
            {summaryRow('Moved out', formatRupees(movedOut), theme.accent)}
            <View style={{ height: 1, backgroundColor: theme.border }} />
            {summaryRow('Into goals (in Expense)', formatRupees(piggyTotal), theme.textPrimary)}
            <View style={{ height: 1, backgroundColor: theme.border }} />
            {summaryRow(
              'Free in Expense',
              formatSignedRupees(freeAfter),
              exceeds ? theme.red : theme.textPrimary,
            )}
            {exceeds ? (
              <Text style={[typography.caption, { color: theme.red }]}>
                You&apos;re distributing more than the {formatSignedRupees(expenseBalance)} left this cycle.
              </Text>
            ) : null}
          </View>
        </Card>

        <View style={{ gap: spacing.s2 }}>
          <Button
            label={total > 0 ? `Redistribute ${formatRupees(total)}` : 'Redistribute'}
            variant="primary"
            size="lg"
            disabled={!isValid}
            onPress={onRedistribute}
          />
          {/* No ledger writes (surplus persists naturally, cumulative model); only this cycle's prompt is dismissed. */}
          <Button
            label="Keep all in Expense"
            variant="ghost"
            size="lg"
            onPress={() => {
              settleCyclePrompt();
              guard.allowLeave();
              router.back();
            }}
          />
        </View>
      </View>

      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard redistribution?"
        body="Nothing has been moved yet. Your amounts will be lost."
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </KeyboardAwareScrollView>
  );
}
