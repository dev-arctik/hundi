// src/components/ConfirmModal.tsx
// The shared confirm-contribution popup shell — the RN counterpart of the .pen §37 family (CxqiZ SIP / VmDPA expense / Sg5xn salary / U9BoS piggy).
// All four share ONE neumorphic modal: header (overline + close — the overline names the flow, the accent Confirm button carries the action, so no separate title), a payer-group (h2 name + stacked quiet category/context lines), a prominent editable amount field (typography.h1 digits, stepping down to h2 only when a long amount won't fit — the amount wins the hierarchy), a variant-specific `children` middle, and a Skip/Confirm action row.
// Every confirm flow uses it: the Home, Income, Expense and Investment pending rows, plus the piggy contribution modal.
//
// Composes the existing shared primitives only: <Overlay> (scrim + Modal + back +
// safe-area + scrim fade), <IconButton> (close), the real
// editable <TextField> (₹ prefix, numeric), and the shared <Button> (ghost Skip,
// primary Confirm). The amount is controlled in PAISE by the caller — the modal
// owns only the rupee text the user types and converts on each keystroke, so the
// caller's live math (goal progress, etc.) tracks the editable value.
//
// LEGACY CATEGORY PROMPT: `askCategory` (set by the caller when the pending ROW
// has no category — templates saved before categories were required) renders
// that bucket's category chips + quick-add. Confirm stays tappable; with nothing
// picked it shows a red "Pick a category" and does NOT call onConfirm. The pick is
// handed to onConfirm(category) so the caller passes it to the repository. The
// body scrolls when a long chip list would overflow the screen.
//
// PAID WITH (expense popups): `paidWith` renders the payment chips and makes a payment REQUIRED, like the manual Add/Edit expense forms.
// The caller seeds it from the row's saved method, else the template's, else none (seedPaymentMethod), never a default first chip (F-60).
// With nothing picked, Confirm shows a red "Pick a payment method" and does not call onConfirm.

import { useState } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';

import { formatShortDate } from '@/core/date';
import { categoryConfig, type EditableRecurringBucket } from '@/core/recurringBuckets';
import { useCategories } from '@/state/useCategories';
import { radius, spacing, typography, useTheme } from '@/theme';
import { getMoneyPrefix } from '@/util/money';
import { MONEY_KEYBOARD, formatMoneyInput, paiseToMoneyInput, parseMoneyInput } from '@/util/moneyInput';

import { AddCategorySheet } from './AddCategorySheet';
import { Button } from './Button';
import { ChipGroup } from './ChipGroup';
import { IconButton } from './IconButton';
import { Overlay } from './Overlay';
import { TextField } from './TextField';
import { useModalEntrance } from './useModalEntrance';

// Widest the modal grows before it stops stretching and centers (the .pen
// confirm-modal caps at 320). Side gutters keep it off the screen edges.
const MAX_WIDTH = 320;
const SCREEN_GUTTER = spacing.s5;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
// The amount digits' named styles: h1 outranks the h2 name; h2 is the fallback when a long amount would overflow the well.
const AMOUNT_STYLE = typography.h1;
const AMOUNT_FALLBACK_STYLE = typography.h2;

export type ConfirmModalProps = {
  visible: boolean;
  onClose: () => void;
  /** Uppercase header overline naming the flow (e.g. "PIGGY CONTRIBUTION"). */
  overline: string;
  /** The payer / goal name shown bold under the header. */
  name: string;
  /** Optional quiet category line under the name (e.g. "Mutual Fund"). */
  categoryLine?: string;
  /**
   * Optional context beside/under the name — quiet gray by default; amber is
   * RESERVED for genuine attention (e.g. overdue), never routine notes.
   */
  contextLine?: { text: string; tone?: 'amber' };
  /** Amount-field label (e.g. "AMOUNT"). */
  amountLabel: string;
  /** Helper line under the amount field. */
  amountHelper?: string;
  /** Controlled amount in PAISE — pre-filled by the caller. */
  amountPaise: number;
  /** Called with the new paise amount on every edit. */
  onAmountChange: (paise: number) => void;
  /** Primary action label. Defaults to "Confirm". */
  confirmLabel?: string;
  /** Ghost action label. Defaults to "Skip". */
  skipLabel?: string;
  /** Disable the Confirm button (e.g. amount ≤ 0). */
  confirmDisabled?: boolean;
  /** Red error under the amount field (replaces the helper) — e.g. why a piggy contribution can't leave Expense. */
  amountError?: string;
  /**
   * Ask for this bucket's category — pass ONLY when the pending row has none
   * (see uncategorisedBucket). Confirm is then blocked until a chip is picked.
   */
  askCategory?: EditableRecurringBucket;
  /**
   * PAID WITH chips (expense confirms). Payment is required: Confirm is blocked with a reason until a method is picked.
   * `value` is controlled by the caller, seeded via seedPaymentMethod.
   */
  paidWith?: { value: string | null; onPick: (name: string) => void };
  /** Called on a valid Confirm; `category` is the prompt's pick (askCategory only). */
  onConfirm: (category?: string) => void;
  onSkip: () => void;
  /** Variant-specific middle (piggy GOAL PROGRESS / SIP-expense paid-with / salary banner). */
  children?: React.ReactNode;
};

export function ConfirmModal({
  visible,
  onClose,
  overline,
  name,
  categoryLine,
  contextLine,
  amountLabel,
  amountHelper,
  amountPaise,
  onAmountChange,
  confirmLabel = 'Confirm',
  skipLabel = 'Skip',
  confirmDisabled = false,
  amountError,
  askCategory,
  paidWith,
  onConfirm,
  onSkip,
  children,
}: ConfirmModalProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  // The field text the user types (Indian-grouped rupees, up to 2 decimals).
  // Seeded from the caller's paise when the modal opens, converted back to paise per keystroke.
  const [amountText, setAmountText] = useState(paiseToMoneyInput(amountPaise));
  // Tracks which prefill the field is currently seeded for, so opening the modal
  // for a new pending row (different amountPaise) re-seeds, but edits while open
  // don't snap back.
  const [seededFor, setSeededFor] = useState<number | null>(null);
  // Legacy category prompt state (askCategory only) — the pick + whether a
  // Confirm tap was blocked for lack of one.
  const [pickedCategory, setPickedCategory] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState(false);
  // Set when a Confirm tap was blocked for lack of a PAID WITH pick (paidWith only).
  const [paymentError, setPaymentError] = useState(false);
  // Whether the typed amount fits the well on one line at h1; a TextInput can't adjustsFontSizeToFit, so a hidden h1 copy measures it instead.
  const [amountFitsLarge, setAmountFitsLarge] = useState(true);

  // Center scale+fade entrance (shared with Dialog and the pickers).
  const cardAnim = useModalEntrance(visible);

  // When the modal opens, seed the field from the current prefill.
  // Seeding here (not on every render) lets the user freely edit while open without the field snapping back.
  if (visible && seededFor !== amountPaise) {
    setSeededFor(amountPaise);
    // Callers echo every keystroke back as amountPaise, so only re-seed when the paise really differ from the text; otherwise "450." would snap to "450" and "450.5" to "450.50" mid-typing.
    if ((parseMoneyInput(amountText) ?? 0) !== amountPaise) {
      setAmountText(amountPaise > 0 ? paiseToMoneyInput(amountPaise) : '');
    }
  }
  if (!visible && seededFor !== null) {
    setSeededFor(null);
    // Closing resets the category prompt so the next pending starts clean.
    setPickedCategory(null);
    setCategoryError(false);
    setPaymentError(false);
  }

  const cardWidth = Math.min(width - SCREEN_GUTTER * 2, MAX_WIDTH);
  // Room the digits get inside the amount well: card padding, the pill well's horizontal padding (TextField: s5), and the prefix gap (s2) come off both sides.
  const amountTextWidth = cardWidth - spacing.s5 * 2 - spacing.s5 * 2 - spacing.s2;
  const moneyPrefix = getMoneyPrefix();
  // Cap the card to the visible screen so a long chip list scrolls, not clips.
  const cardMaxHeight = height - insets.top - insets.bottom - SCREEN_GUTTER * 2;

  // Confirm stays tappable: with a category or payment still owed, surface every missing reason at once and write nothing; otherwise hand the pick (if any) to the caller.
  const handleConfirm = () => {
    const categoryMissing = askCategory != null && pickedCategory == null;
    const paymentMissing = paidWith != null && paidWith.value == null;
    if (categoryMissing || paymentMissing) {
      setCategoryError(categoryMissing);
      setPaymentError(paymentMissing);
      return;
    }
    onConfirm(askCategory ? (pickedCategory ?? undefined) : undefined);
  };
  const contextColor = contextLine?.tone === 'amber' ? theme.amber : theme.textSecondary;

  // Field edit → grouped display text + caller's exact paise, so the caller's live math tracks the value the user sees.
  // A rejected keystroke (2nd dot, 3rd decimal) leaves both unchanged.
  const onChangeAmount = (text: string) => {
    const next = formatMoneyInput(text, amountText);
    setAmountText(next);
    onAmountChange(parseMoneyInput(next) ?? 0);
  };

  return (
    <Overlay visible={visible} onClose={onClose} justify="center">
      <Animated.View
        style={[
          {
            width: cardWidth,
            maxHeight: cardMaxHeight,
            backgroundColor: theme.background, // .pen #1E2028 — carved card feel
            borderRadius: radius.lg, // 28
            // No card shadow — scrim provides the separation (matches CalendarModal).
            padding: spacing.s5, // 24
            gap: spacing.s4, // 16
          },
          cardAnim,
        ]}
      >
        {/* modal-header — the overline names the flow (no separate title; the
            accent Confirm button carries the action) + close icon button. */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: spacing.s3,
          }}
        >
          <Text style={[typography.meta, { color: theme.textSecondary, letterSpacing: 1 }]}>
            {overline}
          </Text>
          <IconButton name="close" variant="standard" size="xs" onPress={onClose} />
        </View>

        {/* Scrollable body — shrinks only when the content outgrows the card cap;
            taps land on chips even while the amount keyboard is up. A ScrollView
            clips its content, so the viewport bleeds into the card padding
            (negative margin + matching content padding) to keep the neumorphic
            chip / field shadows from being cut at the edges. */}
        <ScrollView
          style={{
            flexGrow: 0,
            flexShrink: 1,
            marginHorizontal: -spacing.s5,
            marginVertical: -spacing.s2,
          }}
          contentContainerStyle={{
            gap: spacing.s4,
            paddingHorizontal: spacing.s5,
            paddingVertical: spacing.s2,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* payer-group — h2 name over ONE dot-joined meta line ("Mutual Fund ·
              Repeats monthly · 5th"), matching the list rows' meta language. The
              context piece keeps its own color so an amber overdue note stays
              amber without tinting the category. Extra bottom padding separates
              the identity block from AMOUNT (proximity grouping). */}
          <View style={{ gap: spacing.s1, paddingBottom: spacing.s2 }}>
            <Text style={[typography.h2, { color: theme.textPrimary }]}>{name}</Text>
            {categoryLine || contextLine ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.s1 }}>
                {categoryLine ? (
                  <Text style={[typography.caption, { color: theme.textSecondary }]}>{categoryLine}</Text>
                ) : null}
                {categoryLine && contextLine ? (
                  <Text style={[typography.caption, { color: theme.textSecondary }]}>·</Text>
                ) : null}
                {contextLine ? (
                  <Text style={[typography.caption, { color: contextColor }]}>{contextLine.text}</Text>
                ) : null}
              </View>
            ) : null}
          </View>

          {/* Editable amount — real inset TextField, ₹ prefix, numeric. The digits (and prefix) render in h1 so the amount outranks the h2 name (F-43).
              A long amount that would overflow at h1 steps down to h2 rather than scrolling sideways.
              Helper is muted — it's a whisper, not a second context line. */}
          <TextField
            label={amountLabel}
            prefix={moneyPrefix}
            value={amountText}
            onChangeText={onChangeAmount}
            keyboardType={MONEY_KEYBOARD}
            inputTextStyle={amountFitsLarge ? AMOUNT_STYLE : AMOUNT_FALLBACK_STYLE}
            helper={amountHelper}
            helperMuted
            error={amountError}
          />

          {/* Legacy category prompt — only for an uncategorised pending row. */}
          {askCategory ? (
            <CategoryPrompt
              bucket={askCategory}
              value={pickedCategory}
              onPick={setPickedCategory}
              error={categoryError && pickedCategory == null ? 'Pick a category' : undefined}
            />
          ) : null}

          {/* PAID WITH — expense confirms only; required, with the shared red reason. */}
          {paidWith ? (
            <PaidWithPicker
              value={paidWith.value}
              onPick={paidWith.onPick}
              error={paymentError && paidWith.value == null ? 'Pick a payment method' : undefined}
            />
          ) : null}

          {/* Variant-specific middle (piggy GOAL PROGRESS, etc.). */}
          {children}
        </ScrollView>

        {/* Invisible h1 copy of the prefix + amount at the well's text width: if it wraps past one line, the field drops to the h2 fallback. */}
        <View pointerEvents="none" style={{ position: 'absolute', opacity: 0, width: amountTextWidth }}>
          <Text
            style={AMOUNT_STYLE}
            onTextLayout={(e) => setAmountFitsLarge(e.nativeEvent.lines.length <= 1)}
          >
            {moneyPrefix}
            {amountText}
          </Text>
        </View>

        {/* actions — ghost Skip + primary Confirm, right-aligned. */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: spacing.s3,
          }}
        >
          {/* Muted — the quiet action next to the accent Confirm (matches the
              picker footers' Cancel treatment). */}
          <Button label={skipLabel} variant="ghost" muted size="md" onPress={onSkip} />
          <Button
            label={confirmLabel}
            variant="primary"
            size="md"
            disabled={confirmDisabled}
            onPress={handleConfirm}
          />
        </View>
      </Animated.View>
    </Overlay>
  );
}

// The category chips for one bucket's taxonomy (+ quick-add sheet), shown inside
// the popup when the pending row has no category. Owns its own live category
// query + sheet state so the modal only pays for them when asking.
function CategoryPrompt({
  bucket,
  value,
  onPick,
  error,
}: {
  bucket: EditableRecurringBucket;
  value: string | null;
  onPick: (name: string) => void;
  error?: string;
}) {
  const cfg = categoryConfig(bucket);
  const options = useCategories(cfg.taxonomy);
  const [sheetOpen, setSheetOpen] = useState(false);
  return (
    <>
      <ChipGroup
        variant="modal"
        label={cfg.label}
        options={options}
        value={value}
        onPick={onPick}
        addLabel={cfg.addLabel}
        onAdd={() => setSheetOpen(true)}
        error={error}
      />
      <AddCategorySheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        taxonomy={cfg.taxonomy}
        title={cfg.sheetTitle}
        subtitle={cfg.sheetSubtitle}
        namePlaceholder={cfg.sheetPlaceholder}
        helperText={cfg.sheetHelper}
        existing={options}
        onSaved={onPick}
      />
    </>
  );
}

// The PAID WITH chips for an expense confirm. Owns its live payment-method query so the modal only pays for it on expense popups.
function PaidWithPicker({ value, onPick, error }: { value: string | null; onPick: (name: string) => void; error?: string }) {
  const paymentMethods = useCategories('payment_method');
  return <ChipGroup variant="modal" label="PAID WITH" options={paymentMethods} value={value} onPick={onPick} error={error} />;
}

// The PAID WITH pre-selection: the first saved method among the candidates (the row's own, then its template's), else none.
// Never a default first chip: a guessed method would be recorded silently (F-60).
export function seedPaymentMethod(...saved: (string | null | undefined)[]): string | null {
  return saved.find((m) => m != null) ?? null;
}

// The amber overdue context line for a pending recurring confirm ("Was due Sep 3 · 2 days overdue"), or undefined when not yet overdue.
// Shared so Home and the bucket tabs show the SAME popup identically (F-60).
export function overdueContextLine(dueDate: string | Date, today = new Date()): ConfirmModalProps['contextLine'] {
  const sod = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const due = new Date(dueDate);
  const overdueDays = Math.round((sod(today) - sod(due)) / MS_PER_DAY);
  if (overdueDays <= 0) return undefined;
  return {
    text: `Was due ${formatShortDate(due)} · ${overdueDays} day${overdueDays === 1 ? '' : 's'} overdue`,
    tone: 'amber',
  };
}
