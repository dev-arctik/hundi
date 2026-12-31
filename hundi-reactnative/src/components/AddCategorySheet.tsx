// src/components/AddCategorySheet.tsx
// Quick-add category bottom sheet — the RN counterpart of design/hundi_design.pen
// frame ApSaa (Income — Add Category sheet), built GENERIC over the taxonomy so
// the other four "Add custom X" sheets (Expense category, payment method,
// Saving spend reason, Investment type) reuse it verbatim. Composes the shared
// BottomSheet + TextField + IconPickerGrid (search + grouped glyphs) + Banner(note) + Button primitives;
// saving inserts a user row into the seed-data-backed `categories` table, which
// the parent form's live chip list picks up immediately.

import { useState } from 'react';
import { Keyboard, Text, useWindowDimensions, View } from 'react-native';
import { useKeyboardState } from 'react-native-keyboard-controller';

import { DEFAULT_CATEGORY_ICON } from '@/data/iconCatalog';
import { insertCategory } from '@/db';
import type { Category, Taxonomy } from '@/db';
import { spacing, typography, useTheme } from '@/theme';

import { Banner } from './Banner';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { IconPickerGrid } from './IconPickerGrid';
import { TextField } from './TextField';

// Window height left above the keyboard (dp) that each optional part needs, so the actions and the field in use always stay on screen.
// Below the first, the picker would be squeezed to less than one row of icons while the name is being typed.
const MIN_HEIGHT_FOR_PICKER = 510;
// Below the second, the note gives its space to the icons.
const MIN_HEIGHT_FOR_NOTE = 720;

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
  const [icon, setIcon] = useState(DEFAULT_CATEGORY_ICON);
  const [showError, setShowError] = useState(false);

  // While searching, the header and name field step aside so the matches have room above the keyboard.
  const [searchFocused, setSearchFocused] = useState(false);
  const { height: windowHeight } = useWindowDimensions();
  const keyboardHeight = useKeyboardState((s) => (s.isVisible ? s.height : 0));
  const searching = searchFocused && keyboardHeight > 0;
  const roomAboveKeyboard = windowHeight - keyboardHeight;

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
    setIcon(DEFAULT_CATEGORY_ICON);
    setShowError(false);
    setSearchFocused(false);
  };

  const close = () => {
    reset();
    onClose();
  };

  const onSave = () => {
    if (!trimmed || isDuplicate) {
      setShowError(true);
      // Searching hides the name field, so bring it back or Save would seem to do nothing.
      if (searching) Keyboard.dismiss();
      return;
    }
    insertCategory({ taxonomy, name: trimmed, icon });
    onSaved(trimmed);
    close();
  };

  return (
    <BottomSheet visible={visible} onClose={close}>
      <View style={{ gap: spacing.s4, flexShrink: 1 }}>
        {/* header — title + muted subtitle (the .pen k3AeG group). */}
        {searching ? null : (
          <View style={{ gap: spacing.s1 }}>
            <Text style={[typography.h3, { color: theme.textPrimary }]}>{title}</Text>
            <Text style={[typography.caption, { color: theme.textSecondary }]}>{subtitle}</Text>
          </View>
        )}

        {searching ? null : (
          <TextField
            label={nameLabel}
            placeholder={namePlaceholder}
            value={name}
            onChangeText={setName}
            maxLength={64}
            error={error}
          />
        )}

        {/* icon-section — label + the shared searchable picker, the one part that shrinks to fit. */}
        {searching || roomAboveKeyboard >= MIN_HEIGHT_FOR_PICKER ? (
          <View style={{ gap: spacing.s3, flexShrink: 1 }}>
            {searching ? null : (
              <Text style={[typography.overline, { color: theme.textSecondary }]}>PICK AN ICON</Text>
            )}
            <IconPickerGrid value={icon} onSelect={setIcon} onSearchFocusChange={setSearchFocused} />
          </View>
        ) : null}

        {roomAboveKeyboard >= MIN_HEIGHT_FOR_NOTE ? <Banner variant="note" text={helperText} /> : null}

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
