// src/components/IconTiles.tsx
// Building blocks shared by every icon chooser: the recessed well, and one five-column row of toggle icon tiles.
// Used by the full searchable picker (IconPickerGrid) and the inline Categories quick-pick (CategoryIconGrid), so a tile looks and lines up the same in both.

import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ViewProps } from 'react-native';

import { radius } from '@/theme';

import { IconButton } from './IconButton';
import { Surface } from './Surface';

// Tiles per row, mirroring the .pen 5-column layout.
const COLUMNS = 5;
// Diameter of an IconButton at size md, which every tile uses.
export const ICON_TILE_SIZE = 48;

/** Split glyph names into rows of five. */
export function toIconRows(names: string[]): string[][] {
  const rows: string[][] = [];
  for (let i = 0; i < names.length; i += COLUMNS) rows.push(names.slice(i, i + COLUMNS));
  return rows;
}

// Memoized and prop-free so selecting a tile never re-commits it: Android drops an inset shadow whose View re-commits (see TextField).
const WellBackground = memo(function WellBackground() {
  return <Surface elevation="insetMd" radius={radius.md} pointerEvents="none" style={StyleSheet.absoluteFill} />;
});

/** Inset well with its shadow on a separate layer behind the content. */
export function IconWell({ children, ...rest }: ViewProps) {
  return (
    <View {...rest}>
      <WellBackground />
      {children}
    </View>
  );
}

type IconTileRowProps = {
  names: string[];
  /** The selected glyph when it is in this row, else null, so a new selection only re-renders the two rows it touches. */
  selected: string | null;
  onSelect: (glyph: string) => void;
};

export const IconTileRow = memo(function IconTileRow({ names, selected, onSelect }: IconTileRowProps) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {names.map((name) => (
        <IconButton
          key={name}
          name={name}
          variant="toggle"
          size="md"
          selected={name === selected}
          onPress={() => onSelect(name)}
        />
      ))}
      {/* Pad a short last row so its tiles keep their column position. */}
      {Array.from({ length: COLUMNS - names.length }, (_, i) => (
        <View key={`pad-${i}`} style={{ width: ICON_TILE_SIZE, height: ICON_TILE_SIZE }} />
      ))}
    </View>
  );
});
