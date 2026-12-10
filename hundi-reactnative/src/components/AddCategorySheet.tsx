// src/components/AddCategorySheet.tsx
// Quick-add category bottom sheet — the RN counterpart of design/hundi_design.pen
// frame ApSaa (Income — Add Category sheet), built GENERIC over the taxonomy so
// the other four "Add custom X" sheets (Expense category, payment method,
// Saving spend reason, Investment type) reuse it verbatim. Composes the shared
// BottomSheet + TextField + IconPickerGrid + Banner(note) + Button primitives;
// saving inserts a user row into the seed-data-backed `categories` table, which
// the parent form's live chip list picks up immediately.

import { useState } from 'react';
import { Text, View } from 'react-native';

import { ICON_CATALOG } from '@/data/iconCatalog';
import { insertCategory } from '@/db';
import type { Category, Taxonomy } from '@/db';
import { spacing, typography, useTheme } from '@/theme';

import { Banner } from './Banner';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { IconPickerGrid } from './IconPickerGrid';
import { TextField } from './TextField';

type AddCategorySheetProps = {
  visible: boolean;
  onClose: () => void;
  /** Which taxonomy list the new category is saved into. */
  taxonomy: Taxonomy;
  /** Sheet header — e.g. "Add income category". */
  title: string;
  /** Muted line under the header — e.g. "Create a custom source for tracking income". */
  subtitle: string;
  /** Name-field placeholder — instructional, e.g. "Name your income category". */
  namePlaceholder: string;
  /** Name-field label. Defaults to "CATEGORY NAME" (savings uses "REASON NAME"). */
  nameLabel?: string;
  /** Note-banner copy — e.g. "This category will be saved to your income list…". */
  helperText: string;
  /** The live category list (from useCategories) — used for duplicate checks. */
  existing: Category[];
  /** Fired with the saved name so the parent can auto-select the new chip. */
  onSaved: (name: string) => void;
};

export function AddCategorySheet({
  visible,
  onClose,
  taxonomy,
  title,
  subtitle,
  namePlaceholder,
  nameLabel = 'CATEGORY NAME',
  helperText,
  existing,
  onSaved,
}: AddCategorySheetProps) {
  const theme = useTheme();

  const [name, setName] = useState('');
  // Chosen glyph; defaults to the first catalog entry.
  const [icon, setIcon] = useState(ICON_CATALOG[0].name);
  const [showError, setShowError] = useState(false);

  const trimmed = name.trim();
  const isDuplicate = existing.some((c) => c.name.toLowerCase() === trimmed.toLowerCase());
  const error = !showError
    ? undefined
    : !trimmed
      ? 'Category name is required'
      : isDuplicate
        ? 'That category already exists'
        : undefined;

  // Reset the staged fields so the next open starts clean.
  const reset = () => {
    setName('');
    setIcon(ICON_CATALOG[0].name);
    setShowError(false);
  };

  const close = () => {
    reset();
    onClose();
  };

  const onSave = () => {
    if (!trimmed || isDuplicate) {
      setShowError(true);
      return;
    }
    insertCategory({ taxonomy, name: trimmed, icon });
    onSaved(trimmed);
    close();
  };

  return (
    <BottomSheet visible={visible} onClose={close}>
      <View style={{ gap: spacing.s4 }}>
        {/* header — title + muted subtitle (the .pen k3AeG group). */}
        <View style={{ gap: spacing.s1 }}>
          <Text style={[typography.h3, { color: theme.textPrimary }]}>{title}</Text>
          <Text style={[typography.caption, { color: theme.textSecondary }]}>{subtitle}</Text>
        </View>

        <TextField
          label={nameLabel}
          placeholder={namePlaceholder}
          value={name}
          onChangeText={setName}
          maxLength={64}
          error={error}
        />

        {/* icon-section — label row + the inset two-row scrolling glyph grid. */}
        <View style={{ gap: spacing.s3 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={[typography.overline, { color: theme.textSecondary }]}>PICK AN ICON</Text>
            <Text style={[typography.caption, { color: theme.textSecondary }]}>Swipe for more {'>'}</Text>
          </View>
          <IconPickerGrid icons={ICON_CATALOG} value={icon} onSelect={setIcon} />
        </View>

        <Banner variant="note" text={helperText} />

        {/* actions — muted ghost Cancel + primary Save (Save stretches, per the .pen). */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s2 }}>
          <Button label="Cancel" variant="ghost" muted size="md" onPress={close} />
          <View style={{ flex: 1 }}>
            <Button label="Save category" variant="primary" size="md" onPress={onSave} />
          </View>
        </View>
      </View>
    </BottomSheet>
  );
}
