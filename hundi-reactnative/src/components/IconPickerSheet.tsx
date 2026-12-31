// src/components/IconPickerSheet.tsx
// Searchable icon-picker bottom sheet — mirrors design/hundi_design.pen frame
// qeDG7 (Piggy "Choose an icon"). Composes the shared <BottomSheet> with a
// header, the searchable <IconPickerGrid>, a flat <Banner variant="note">, and a
// Cancel/Select action row. Selection is staged locally (`pending`) and only
// committed via Select, so Cancel / scrim-dismiss leaves the caller's value
// untouched. Opened by the Piggy form's "More" and the Categories forms' "More
// icons"; the copy defaults to the piggy wording and is overridable per caller.

import { useState } from 'react';
import { Text, View } from 'react-native';
import { useKeyboardState } from 'react-native-keyboard-controller';

import { spacing, typography, useTheme } from '@/theme';

import { Banner } from './Banner';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { IconPickerGrid } from './IconPickerGrid';

type IconPickerSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** Currently committed glyph — preselected into the staged `pending` on open. */
  value: string;
  /** Fired with the staged glyph when the user taps Select. */
  onSelect: (glyph: string) => void;
  title?: string;
  subtitle?: string;
  helperText?: string;
};

export function IconPickerSheet({
  visible,
  onClose,
  value,
  onSelect,
  title = 'Choose an icon',
  subtitle = 'Pick an icon for your piggy goal',
  helperText = 'This icon appears on your piggy bank card and goal screen',
}: IconPickerSheetProps) {
  const theme = useTheme();

  // Staged selection, reset on each open so the sheet always starts from the caller's committed value.
  // The search resets by itself: the closed Modal unmounts the picker that owns it.
  const [pending, setPending] = useState(value);
  // The search field is this sheet's only input, so keyboard up = searching: the header and note then give the results their room.
  const searching = useKeyboardState((s) => s.isVisible);

  // Reset while rendering (React's "adjust state when a prop changes" pattern) rather than in an effect, so the reopened sheet never paints one frame of the previous staging.
  const [seededFrom, setSeededFrom] = useState({ visible, value });
  if (seededFrom.visible !== visible || seededFrom.value !== value) {
    setSeededFrom({ visible, value });
    if (visible) setPending(value);
  }

  const commit = () => {
    onSelect(pending);
    onClose();
  };

  // No `title` prop on BottomSheet — we render the full header (title + tight
  // subtitle) as the first child so the two stay grouped at gap s1, instead of
  // the sheet's looser s4 body gap.
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      {/* header (jVRCC) — h3 title + caption subtitle. */}
      {searching ? null : (
        <View style={{ gap: spacing.s1 }}>
          <Text style={[typography.h3, { color: theme.textPrimary }]}>{title}</Text>
          <Text style={[typography.caption, { color: theme.textSecondary }]}>{subtitle}</Text>
        </View>
      )}

      <IconPickerGrid value={pending} onSelect={setPending} />

      {searching ? null : <Banner variant="note" text={helperText} />}

      {/* actions (T7H5CU) — muted ghost Cancel + primary Select (fills remaining width). */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s2 }}>
        <Button label="Cancel" variant="ghost" muted size="md" onPress={onClose} />
        <View style={{ flex: 1 }}>
          <Button label="Select" variant="primary" size="md" onPress={commit} />
        </View>
      </View>
    </BottomSheet>
  );
}
