// src/components/ChipGroup.tsx
// One labeled single-select chip group — the category / payment-method / reason
// selector shared by the entry forms (ExpenseForm, IncomeForm), the recurring
// template editor, and the confirm popups (PAID WITH + the legacy "pick a
// category" prompt). Overline label → wrapping chips (selected chips show their
// glyph, the .pen RF2n2 / c19HY pair) → optional "+ Add" chip → optional red
// error caption. `variant` only swaps the label treatment (form overline vs the
// confirm popup's compact meta label), so one component serves both surfaces.

import { Text, View } from 'react-native';

import { spacing, typography, useTheme } from '@/theme';

import { Chip } from './Chip';

export type ChipGroupOption = { id: number; name: string; icon: string };

// Glyph for a synthetic chip whose value is no longer in the active list.
const ARCHIVED_ICON = 'inventory_2';

type ChipGroupProps = {
  /** Uppercase group label (e.g. "EXPENSE CATEGORY", "PAID WITH"). */
  label: string;
  /** Live active-only options (from useCategories). */
  options: ChipGroupOption[];
  /** Currently selected name, matched case-insensitively (legacy rows). */
  value: string | null;
  /** Fired with the tapped chip's name — the caller decides select vs toggle-off. */
  onPick: (name: string) => void;
  /** Trailing "+ Add …" chip label; the chip renders only with `onAdd`. */
  addLabel?: string;
  onAdd?: () => void;
  /** Red caption under the chips (e.g. "Pick a category"). */
  error?: string;
  /** 'form' = overline label (entry screens); 'modal' = compact meta label (confirm popups). */
  variant?: 'form' | 'modal';
};

export function ChipGroup({
  label,
  options,
  value,
  onPick,
  addLabel = 'Add category',
  onAdd,
  error,
  variant = 'form',
}: ChipGroupProps) {
  const theme = useTheme();
  // ARCHIVED-VALUE EDGE: options are active-only, but when editing a row whose
  // value was archived after the fact it isn't in `options`. Append a synthetic
  // chip so the existing selection stays visible + re-selectable.
  const hasValue = value != null && options.some((o) => o.name.toLowerCase() === value.toLowerCase());
  const display = value != null && !hasValue ? [...options, { id: -1, name: value, icon: ARCHIVED_ICON }] : options;

  // The confirm popups use the compact meta label (matches the modal header).
  const labelStyle =
    variant === 'modal'
      ? [typography.meta, { color: theme.textSecondary, letterSpacing: 1 }]
      : [typography.overline, { color: theme.textSecondary }];

  return (
    <View style={{ gap: spacing.s2 }}>
      <Text style={labelStyle}>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s2 }}>
        {display.map((opt) => {
          const selected = value?.toLowerCase() === opt.name.toLowerCase();
          return (
            <Chip
              key={opt.id}
              label={opt.name}
              icon={selected ? opt.icon : undefined}
              selected={selected}
              onPress={() => onPick(opt.name)}
            />
          );
        })}
        {onAdd ? <Chip label={addLabel} icon="add" variant="add" onPress={onAdd} /> : null}
      </View>
      {error ? <Text style={[typography.caption, { color: theme.red }]}>{error}</Text> : null}
    </View>
  );
}
