// src/components/PiggyForm.tsx
// Shared body for the two piggy-config screens — Create (design frame JxPQv) and
// Edit (ZewoL). Both are the identical form skeleton: icon quick-pick + "More"
// searchable sheet → goal-name field → target field → conditional monthly field →
// a 3-option trigger radio list (after-salary / custom-date / manual) → an Expense
// disclosure banner → a bottom CTA. The ONLY differences are the CTA label, the
// pre-filled initial values, and (Edit-only) a target floor = current balance with
// its helper line. Keeping the form in ONE controlled+presentational component is
// the DRYest mapping of the .pen's two-frames-one-shape design; the thin route
// files (create.tsx / [id]/edit.tsx) own data fetching + the commit handler.

import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { Banner } from './Banner';
import { Button } from './Button';
import { Chip } from './Chip';
import { IconButton } from './IconButton';
import { IconPickerSheet } from './IconPickerSheet';
import { Radio } from './Radio';
import { TextField } from './TextField';
import type { PiggyTriggerType } from '@/db/repository';
import { QUICK_PICK_ICONS } from '@/data/iconCatalog';
import { spacing, typography, useTheme } from '@/theme';
import { formatRupees, getMoneyPrefix } from '@/util/money';
import { MONEY_KEYBOARD, formatMoneyInput, paiseToMoneyInput, parseMoneyInput } from '@/util/moneyInput';

// The form's value shape — what Create persists via insertPiggyBank and Edit via
// updatePiggyBank. Amounts are PAISE here (the form parses the rupee fields and
// multiplies up), so callers hand them straight to the repo. monthly is null for
// the Manual trigger; triggerDay is non-null only for specific_date.
export type PiggyFormValues = {
  icon: string;
  name: string;
  targetPaise: number | null;
  monthlyPaise: number | null;
  triggerType: PiggyTriggerType;
  triggerDay: number | null;
};

type PiggyFormProps = {
  /** Pre-fill (Edit passes the piggy's current values; Create omits → defaults). */
  initial?: Partial<PiggyFormValues>;
  /** CTA label — "Create piggy bank" | "Save changes". */
  submitLabel: string;
  /** Commit handler — called with the validated values on CTA press. */
  onSubmit: (v: PiggyFormValues) => void;
  /**
   * Edit-only target FLOOR (paise) = the piggy's current balance — the target can
   * never be set below money already saved. Undefined on Create (no floor).
   */
  minTargetPaise?: number;
  /** Edit-only helper line under the target field (the "current balance" note). */
  targetHelper?: string;
  /**
   * Fired (with true) the first time any field changes after mount — the route's
   * discard-guard dirty signal. The form owns its state, so the route can't
   * diff values itself.
   */
  onDirtyChange?: (dirty: boolean) => void;
};

// Custom-date day picker presets — same payday concept as onboarding/salary.tsx;
// any day 1–31 is allowed via the free-form field. Month-end clamping (day 31 →
// last day of short months) lands with the firing-round scheduler — the stored
// trigger_day is the user's literal pick.
const DAY_PRESETS: { label: string; day: number }[] = [
  { label: '1st', day: 1 },
  { label: '7th', day: 7 },
  { label: '15th', day: 15 },
  { label: '25th', day: 25 },
  { label: '30th', day: 30 },
];

const MAX_DAY = 31;

// Trigger options, in .pen row order. Row 1 helper copy is the product-decision
// override (the .pen's "Direct cut…" wording is intentionally replaced).
const TRIGGERS: { type: PiggyTriggerType; title: string; helper: string }[] = [
  {
    type: 'after_income_split',
    title: 'After salary split',
    helper: "When you confirm your salary, we'll queue this contribution for you to approve.",
  },
  {
    type: 'specific_date',
    title: 'Custom date',
    helper: "Pick a day of the month — we'll remind you",
  },
  {
    type: 'manual',
    title: 'Manual',
    helper: 'No reminders — contribute when you want',
  },
];

// Parse a free-form day string into a valid 1–31 integer, or null.
function parseDay(text: string): number | null {
  if (!text) return null;
  const n = Number(text);
  return Number.isInteger(n) && n >= 1 && n <= MAX_DAY ? n : null;
}

// Map a 1–31 day into the matching preset chip label, or '' when it's a free-form
// day (so the picker shows it in the "other day" field, not a selected chip).
function dayToChip(day: number | null): string {
  return DAY_PRESETS.find((d) => d.day === day)?.label ?? '';
}

export function PiggyForm({
  initial,
  submitLabel,
  onSubmit,
  minTargetPaise,
  targetHelper,
  onDirtyChange,
}: PiggyFormProps) {
  const theme = useTheme();

  // Initial trigger drives the day-picker seeding below; default for Create is
  // after_income_split (the .pen's first radio).
  const initialTrigger = initial?.triggerType ?? 'after_income_split';
  // Seed the day picker from the initial triggerDay: a preset day selects its chip
  // (empty free-form field); a non-preset day goes into the free-form field.
  const initialChip = dayToChip(initial?.triggerDay ?? null) || '15th';
  const initialOtherDay =
    initial?.triggerDay != null && dayToChip(initial.triggerDay) === ''
      ? String(initial.triggerDay)
      : '';

  // Chosen glyph; default = first quick-pick (flight).
  const [icon, setIcon] = useState(initial?.icon ?? QUICK_PICK_ICONS[0]);
  // Full searchable icon-picker sheet visibility (overlay, not a route).
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [name, setName] = useState(initial?.name ?? '');
  // Amount fields are kept as Indian-grouped rupee strings with up to 2 decimals ("1,20,000.50").
  // Seeded from the initial paise, so Edit opens showing the exact stored amount.
  const [target, setTarget] = useState(initial?.targetPaise != null ? paiseToMoneyInput(initial.targetPaise) : '');
  const [monthly, setMonthly] = useState(initial?.monthlyPaise != null ? paiseToMoneyInput(initial.monthlyPaise) : '');
  const [trigger, setTrigger] = useState<PiggyTriggerType>(initialTrigger);

  // Custom-date day: a selected preset chip OR a free-form field (the field wins).
  const [dayChip, setDayChip] = useState(initialChip);
  const [otherDay, setOtherDay] = useState(initialOtherDay);
  const [showError, setShowError] = useState(false);

  // Dirty signal — any field change AFTER the first render flags the route's
  // discard guard (the initial seed/prefill doesn't count as user input).
  const mountedRef = useRef(false);
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    onDirtyChange?.(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [icon, name, target, monthly, trigger, dayChip, otherDay]);

  const isManual = trigger === 'manual';
  const isSpecificDate = trigger === 'specific_date';

  const targetPaise = parseMoneyInput(target);
  const monthlyPaise = parseMoneyInput(monthly);

  // Only allow a digit string up to 31 into the free-form day field.
  const onChangeOtherDay = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '');
    if (digits === '') return setOtherDay('');
    const n = Number(digits);
    if (n >= 0 && n <= MAX_DAY) setOtherDay(digits);
  };

  const customDay = parseDay(otherDay);
  const customDayInvalid = otherDay.length > 0 && customDay == null;

  // Resolve the chosen custom date: a valid free-form value wins, else the chip.
  const resolveDay = (): number =>
    customDay ?? DAY_PRESETS.find((d) => d.label === dayChip)?.day ?? 15;

  // Overshoot hint (OQ-P1): monthly > target is allowed (not blocked). The rule
  // that scheduled auto-contributions cap the FINAL payment to land exactly on
  // goal is firing-round logic — not implemented here, just hinted.
  const showOvershootHint =
    !isManual && targetPaise != null && monthlyPaise != null && monthlyPaise > targetPaise;

  // Target floor (Edit only): the new target can't drop below money already saved.
  const belowFloor = minTargetPaise != null && targetPaise != null && targetPaise < minTargetPaise;

  // CTA validity: name non-empty; target > 0; monthly > 0 if non-manual; a valid
  // day if specific_date; and (Edit) the target meets the current-balance floor.
  const nameValid = name.trim().length > 0;
  const isValid =
    nameValid &&
    targetPaise != null &&
    !belowFloor &&
    (isManual || monthlyPaise != null) &&
    (!isSpecificDate || !customDayInvalid);

  // Target field error: the floor message wins over the "above ₹0" message (a
  // value below the floor is non-null, so the ₹0 branch can't fire here anyway).
  const targetError = !showError
    ? undefined
    : belowFloor
      ? `Target must be at least ${formatRupees(minTargetPaise!)} (current balance).`
      : targetPaise == null
        ? 'Enter a target above ₹0'
        : undefined;

  const onPressSubmit = () => {
    if (!isValid) {
      setShowError(true);
      return;
    }
    onSubmit({
      icon,
      name: name.trim(),
      targetPaise,
      monthlyPaise: isManual ? null : monthlyPaise!,
      triggerType: trigger,
      triggerDay: isSpecificDate ? resolveDay() : null,
    });
  };

  return (
    <>
      {/* form — vertical, s5 gap. */}
      <View style={{ gap: spacing.s5 }}>
        {/* field-icon — overline + horizontal quick-pick tiles + "More". */}
        <View style={{ gap: spacing.s2 }}>
          <Text style={[typography.overline, { color: theme.textSecondary }]}>GOAL ICON</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.s2 }}>
            {/* Quick-pick tiles. If the chosen glyph came from the full picker and
                isn't in the quick-pick set, prepend it so the row always reflects
                (and keeps selected) the user's actual choice. */}
            {(QUICK_PICK_ICONS.includes(icon) ? QUICK_PICK_ICONS : [icon, ...QUICK_PICK_ICONS]).map(
              (glyph) => (
                // toggle icon-button: selected = J8JA3, unselected = BX06k.
                <IconButton
                  key={glyph}
                  name={glyph}
                  variant="toggle"
                  size="md"
                  selected={icon === glyph}
                  onPress={() => setIcon(glyph)}
                />
              ),
            )}
            {/* "More" — btn-ghost-sm → full searchable icon picker (qeDG7),
                opened in-place as an overlay sheet (not a route). */}
            <Button
              label="More"
              variant="ghost"
              size="sm"
              icon="chevron_right"
              onPress={() => setIconPickerOpen(true)}
            />
          </View>
        </View>

        {/* field-goal-name — overline + textfield. */}
        <View style={{ gap: spacing.s2 }}>
          <Text style={[typography.overline, { color: theme.textSecondary }]}>GOAL NAME</Text>
          <TextField
            placeholder="What are you saving for?"
            value={name}
            onChangeText={setName}
            maxLength={64}
            error={showError && !nameValid ? 'Give your goal a name' : undefined}
          />
        </View>

        {/* field-target — jZS05 prefix field. Edit shows the current-balance helper
            + enforces the floor; Create has no helper. */}
        <TextField
          label="TARGET AMOUNT"
          prefix={getMoneyPrefix()}
          placeholder="Enter target amount"
          value={target}
          onChangeText={(text) => setTarget((prev) => formatMoneyInput(text, prev))}
          keyboardType={MONEY_KEYBOARD}
          helper={targetHelper}
          error={targetError}
        />

        {/* field-monthly — conditionally rendered (NOT manual). jZS05 prefix field,
            helper enabled. NOTE: scheduled auto-contributions cap the final payment
            to land exactly on goal — firing-round logic. */}
        {!isManual ? (
          <TextField
            label="MONTHLY CONTRIBUTION"
            prefix={getMoneyPrefix()}
            placeholder="Enter monthly amount"
            value={monthly}
            onChangeText={(text) => setMonthly((prev) => formatMoneyInput(text, prev))}
            keyboardType={MONEY_KEYBOARD}
            helper={
              showOvershootHint
                ? 'Your first contribution will fully fund this.'
                : 'Funded from your Expense budget'
            }
            error={showError && monthlyPaise == null ? 'Enter a monthly amount above ₹0' : undefined}
          />
        ) : null}

        {/* field-trigger — overline + radio list (s4 gap between rows). */}
        <View style={{ gap: spacing.s3 }}>
          <Text style={[typography.overline, { color: theme.textSecondary }]}>WHEN TO CONTRIBUTE</Text>
          <View style={{ gap: spacing.s4 }}>
            {TRIGGERS.map((t) => (
              <View key={t.type} style={{ gap: spacing.s3 }}>
                <Radio
                  selected={trigger === t.type}
                  title={t.title}
                  helper={t.helper}
                  onPress={() => setTrigger(t.type)}
                />

                {/* Custom date reveals a day picker below its row when selected.
                    Reuses the onboarding salary-day pattern (chips + free-form). */}
                {t.type === 'specific_date' && isSpecificDate ? (
                  <View style={{ paddingLeft: spacing.s7, gap: spacing.s2 }}>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 }}>
                      {DAY_PRESETS.map((d) => (
                        <Chip
                          key={d.label}
                          label={d.label}
                          selected={!otherDay && dayChip === d.label}
                          onPress={() => {
                            setDayChip(d.label);
                            setOtherDay('');
                          }}
                        />
                      ))}
                    </View>
                    <TextField
                      placeholder="Some other day (1st - 31st)"
                      value={otherDay}
                      onChangeText={onChangeOtherDay}
                      keyboardType="number-pad"
                      maxLength={2}
                      error={customDayInvalid ? 'Enter a day 1–31' : undefined}
                    />
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* banner-expense-disclosure — K1n91 banner-info. */}
      <Banner
        variant="info"
        icon="account_balance_wallet"
        title="Funded from your Expense budget"
        body="Each contribution reduces this month's Expense allocation. You'll confirm based on the trigger above."
      />

      {/* cta — u9o94Q primary/large, full width, disabled until valid. Label from
          the caller ("Create piggy bank" | "Save changes"). */}
      <Button label={submitLabel} variant="primary" size="lg" disabled={!isValid} onPress={onPressSubmit} />

      {/* Full searchable icon picker (qeDG7) — overlay sheet. Commits the chosen
          glyph into the form's icon state on Select. */}
      <IconPickerSheet
        visible={iconPickerOpen}
        onClose={() => setIconPickerOpen(false)}
        value={icon}
        onSelect={setIcon}
      />
    </>
  );
}
