// src/components/IconPickerSheet.tsx
// Searchable icon-picker bottom sheet — mirrors design/hundi_design.pen frame
// qeDG7 (Piggy "Choose an icon"). Composes the shared <BottomSheet> with a
// header, <SearchBar>, the two-row <IconPickerGrid>, a flat <Banner variant="note">, and a
// Cancel/Select action row. Selection is staged locally (`pending`) and only
// committed via Select, so Cancel / scrim-dismiss leaves the caller's value
// untouched. Generic over the catalog → reused by the 5 future "Add custom X"
// sheets (Investment buy-type, Savings reason, Expense category, payment
// method, Income category) that all "pick a glyph from the catalog".

import { useState } from 'react';
import { Text, View } from 'react-native';

import { ICON_CATALOG } from '@/data/iconCatalog';
import { spacing, typography, useTheme } from '@/theme';

import { Banner } from './Banner';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { IconPickerGrid } from './IconPickerGrid';
import { SearchBar } from './SearchBar';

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

// Case-insensitive substring match against the glyph name AND its keyword tags,
// so a natural-language query ("car", "vacation") surfaces the right glyph.
function filterCatalog(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return ICON_CATALOG;
  return ICON_CATALOG.filter(
    (e) => e.name.toLowerCase().includes(q) || e.tags.some((t) => t.includes(q)),
  );
}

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

  // Staged selection + live query.
  // Reset on each open so the sheet always starts from the caller's committed value with a cleared search.
  const [pending, setPending] = useState(value);
  const [query, setQuery] = useState('');

  // Reset while rendering (React's "adjust state when a prop changes" pattern) rather than in an effect, so the reopened sheet never paints one frame of the previous staging.
  const [seededFrom, setSeededFrom] = useState({ visible, value });
  if (seededFrom.visible !== visible || seededFrom.value !== value) {
    setSeededFrom({ visible, value });
    if (visible) {
      setPending(value);
      setQuery('');
    }
  }

  const filtered = filterCatalog(query);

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
      <View style={{ gap: spacing.s1 }}>
        <Text style={[typography.h3, { color: theme.textPrimary }]}>{title}</Text>
        <Text style={[typography.caption, { color: theme.textSecondary }]}>{subtitle}</Text>
      </View>

      <SearchBar placeholder="Search icons" value={query} onChangeText={setQuery} />

      {/* icon-section (xrqZy) — label row + the two-row scrolling grid. */}
      <View style={{ gap: spacing.s3 }}>
        {/* label-wrap (r93G7) — overline left, swipe hint right. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={[typography.overline, { color: theme.textSecondary }]}>PICK AN ICON</Text>
          <Text style={[typography.caption, { color: theme.textSecondary }]}>Swipe for more ›</Text>
        </View>

        <IconPickerGrid icons={filtered} value={pending} onSelect={setPending} />
      </View>

      <Banner variant="note" text={helperText} />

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
