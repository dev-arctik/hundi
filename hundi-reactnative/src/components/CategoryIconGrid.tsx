// src/components/CategoryIconGrid.tsx
// Inline icon field for the Categories & Tags Add / Edit Entry forms (.pen mxwxE / o1fD9E icon-grid r6sS4y).
// An inset well with a short quick-pick of everyday glyphs, five per row, plus a "More icons" button that opens the full searchable IconPickerSheet.

import { useState } from 'react';
import { View } from 'react-native';

import { CATEGORY_QUICK_PICK_ICONS } from '@/data/iconCatalog';
import { spacing } from '@/theme';

import { Button } from './Button';
import { IconPickerSheet } from './IconPickerSheet';
import { IconTileRow, IconWell, toIconRows } from './IconTiles';

type CategoryIconGridProps = {
  /** Currently selected glyph. */
  value: string;
  /** Fired with the tapped glyph. */
  onSelect: (glyph: string) => void;
  /** What the icon is for, as the taxonomy names it ("category", "source", "method"), for the full picker's copy. */
  noun: string;
};

export function CategoryIconGrid({ value, onSelect, noun }: CategoryIconGridProps) {
  const [pickerOpen, setPickerOpen] = useState(false);

  // A glyph from the full picker takes the first tile (dropping the last quick-pick), so the selection always shows in the grid.
  const glyphs = CATEGORY_QUICK_PICK_ICONS.includes(value)
    ? CATEGORY_QUICK_PICK_ICONS
    : [value, ...CATEGORY_QUICK_PICK_ICONS.slice(0, -1)];

  return (
    <View style={{ gap: spacing.s2 }}>
      <IconWell style={{ padding: spacing.s3, gap: spacing.s2 }}>
        {toIconRows(glyphs).map((names, i) => (
          <IconTileRow key={i} names={names} selected={names.includes(value) ? value : null} onSelect={onSelect} />
        ))}
      </IconWell>

      <View style={{ alignItems: 'center' }}>
        <Button label="More icons" variant="ghost" size="sm" icon="chevron_right" onPress={() => setPickerOpen(true)} />
      </View>

      <IconPickerSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        value={value}
        onSelect={onSelect}
        subtitle={`Pick an icon for this ${noun}`}
        helperText={`This icon appears wherever you see this ${noun}`}
      />
    </View>
  );
}
