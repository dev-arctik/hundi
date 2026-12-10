// src/components/CategoryIconGrid.tsx
// Inline icon picker for the Categories & Tags Add / Edit Entry forms (.pen
// mxwxE / o1fD9E icon-grid r6sS4y): an inset well holding a wrapped grid of
// toggle icon tiles (5 per row), the selected glyph highlighted. Unlike the
// horizontally-scrolling IconPickerGrid (used inside bottom sheets), this is a
// static wrapped grid that lives directly in the form body. Reuses the shared
// IconButton (toggle variant) + Surface (inset well) + the app icon catalog.

import { View } from 'react-native';

import { ICON_CATALOG } from '@/data/iconCatalog';
import { radius, spacing } from '@/theme';

import { IconButton } from './IconButton';
import { Surface } from './Surface';

// Tiles per row, mirroring the .pen 5-column layout.
const COLS = 5;
// How many glyphs the inline grid shows (the .pen grid is 6 rows × 5 = 30). The
// full searchable catalog is offered via the sheet picker elsewhere; this inline
// grid is a fixed quick-pick of the first N catalog glyphs.
const VISIBLE = 30;

type CategoryIconGridProps = {
  /** Currently selected glyph. */
  value: string;
  /** Fired with the tapped glyph. */
  onSelect: (glyph: string) => void;
};

export function CategoryIconGrid({ value, onSelect }: CategoryIconGridProps) {
  // First N catalog glyphs, plus the current value if it's outside that slice
  // (e.g. a seed/user icon further down the catalog) so the selection always
  // shows highlighted in the grid.
  const base = ICON_CATALOG.slice(0, VISIBLE).map((e) => e.name);
  const glyphs = base.includes(value) ? base : [value, ...base.slice(0, VISIBLE - 1)];

  // Split into rows of COLS for the wrapped grid.
  const rows: string[][] = [];
  for (let i = 0; i < glyphs.length; i += COLS) rows.push(glyphs.slice(i, i + COLS));

  return (
    <Surface elevation="insetMd" radius={radius.md} style={{ padding: spacing.s3, gap: spacing.s2 }}>
      {rows.map((row, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {row.map((glyph) => (
            <IconButton
              key={glyph}
              name={glyph}
              variant="toggle"
              size="md"
              selected={glyph === value}
              onPress={() => onSelect(glyph)}
            />
          ))}
          {/* Pad a short last row so tiles keep their column position (md = 48px). */}
          {row.length < COLS
            ? Array.from({ length: COLS - row.length }).map((_, p) => (
                <View key={`pad-${p}`} style={{ width: 48, height: 48 }} />
              ))
            : null}
        </View>
      ))}
    </Surface>
  );
}
