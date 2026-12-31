// src/components/IconPickerGrid.tsx
// The app's one full icon picker: a search bar over an inset well that scrolls the whole icon catalog vertically, five tiles per row under group headings.
// Used inside bottom sheets by IconPickerSheet (piggy goals, Categories "More icons") and AddCategorySheet.
// Opens scrolled to the current icon, or at the top while that is still the untouched default; typing flattens the groups into a ranked list of matches.
// Rows are virtualized because each tile carries neumorphic shadows, and mounting the whole catalog at once would stall the sheet's slide-up.

import { useMemo, useRef, useState } from 'react';
import { Keyboard, Text, View } from 'react-native';
import { FlatList } from 'react-native-gesture-handler';

import { DEFAULT_CATEGORY_ICON, ICON_GROUPS, searchIcons } from '@/data/iconCatalog';
import { radius, spacing, typography, useTheme } from '@/theme';

import { ICON_TILE_SIZE, IconTileRow, IconWell, toIconRows } from './IconTiles';
import { SearchBar } from './SearchBar';

type IconPickerGridProps = {
  /** Currently selected glyph. */
  value: string;
  /** Fired with the tapped glyph; pass a stable function so unaffected rows skip re-rendering. */
  onSelect: (glyph: string) => void;
  /** Fired as the search field gains or loses focus, so a sheet can give the results its room. */
  onSearchFocusChange?: (focused: boolean) => void;
};

type PickerRow = { key: string; heading: string } | { key: string; names: string[] };

// Row heights are fixed so the list can open at the selected icon without measuring everything above it.
const HEADING_HEIGHT = 32; // fits the 15px overline up to 2x font scale
const TILE_ROW_HEIGHT = ICON_TILE_SIZE + spacing.s2;
// About five rows; the well shrinks below this when the sheet runs out of room.
const WELL_HEIGHT = 296;
// Enough rows to fill the well on the first frame.
const INITIAL_ROWS = 7;

function groupRows(title: string, names: string[]): PickerRow[] {
  return [
    { key: `heading-${title}`, heading: title.toUpperCase() },
    ...toIconRows(names).map((row) => ({ key: row[0], names: row })),
  ];
}

const CATALOG_ROWS: PickerRow[] = ICON_GROUPS.flatMap((g) => groupRows(g.title, g.icons.map((i) => i.name)));

const rowHeight = (row: PickerRow) => ('heading' in row ? HEADING_HEIGHT : TILE_ROW_HEIGHT);
const holds = (row: PickerRow, glyph: string) => 'names' in row && row.names.includes(glyph);

export function IconPickerGrid({ value, onSelect, onSearchFocusChange }: IconPickerGridProps) {
  const theme = useTheme();
  const listRef = useRef<FlatList<PickerRow>>(null);
  const [query, setQuery] = useState('');
  // The icon the full list opens at. Fixed while browsing so tapping a tile never moves the list.
  const [anchor, setAnchor] = useState(value);
  const isSearch = query.trim().length > 0;

  const { rows, offsets, openAt } = useMemo(() => {
    let list: PickerRow[];
    if (isSearch) {
      list = toIconRows(searchIcons(query)).map((names) => ({ key: names[0], names }));
    } else if (CATALOG_ROWS.some((row) => holds(row, anchor))) {
      list = CATALOG_ROWS;
    } else {
      // An icon from outside the catalog (an imported backup, say) still has to show as the current choice.
      list = [...groupRows('Current icon', [anchor]), ...CATALOG_ROWS];
    }
    // Distance of each row from the top, including the content padding.
    const tops: number[] = [];
    let top: number = spacing.s2;
    for (const row of list) {
      tops.push(top);
      top += rowHeight(row);
    }
    // One row early, so the selected row's heading or neighbours show above it.
    // The default icon isn't a choice the user made, and it sits in the last group, so it opens the list at the top instead.
    const start = isSearch || anchor === DEFAULT_CATEGORY_ICON ? 0 : Math.max(0, list.findIndex((row) => holds(row, anchor)) - 1);
    return { rows: list, offsets: tops, openAt: start };
  }, [query, isSearch, anchor]);

  const onChangeQuery = (text: string) => {
    // Clearing the search returns to the full list at whatever is selected by then.
    if (isSearch && !text.trim()) setAnchor(value);
    // New matches start at the top, not wherever the last results were scrolled to.
    if (text.trim()) listRef.current?.scrollToOffset({ offset: 0, animated: false });
    setQuery(text);
  };

  return (
    <View style={{ gap: spacing.s3, flexShrink: 1 }}>
      <SearchBar
        placeholder="Search icons"
        value={query}
        onChangeText={onChangeQuery}
        onFocus={() => onSearchFocusChange?.(true)}
        onBlur={() => onSearchFocusChange?.(false)}
        onBack={() => {
          onChangeQuery('');
          Keyboard.dismiss();
        }}
      />

      <IconWell style={{ height: WELL_HEIGHT, flexShrink: 1 }}>
        {/* gesture-handler's FlatList, so scrolling back up moves the list and not the whole sheet (see BottomSheet). */}
        <FlatList
          // A fresh list per mode, so leaving a search re-applies initialScrollIndex.
          key={isSearch ? 'search' : 'browse'}
          ref={listRef}
          data={rows}
          extraData={value}
          keyExtractor={(row) => row.key}
          renderItem={({ item }) =>
            'heading' in item ? (
              <View style={{ height: HEADING_HEIGHT, justifyContent: 'center' }}>
                <Text numberOfLines={1} style={[typography.overline, { color: theme.textSecondary }]}>
                  {item.heading}
                </Text>
              </View>
            ) : (
              <View style={{ height: TILE_ROW_HEIGHT, justifyContent: 'center' }}>
                <IconTileRow names={item.names} selected={item.names.includes(value) ? value : null} onSelect={onSelect} />
              </View>
            )
          }
          getItemLayout={(_, index) => ({ length: rowHeight(rows[index]), offset: offsets[index], index })}
          initialScrollIndex={openAt > 0 ? openAt : undefined}
          initialNumToRender={INITIAL_ROWS}
          maxToRenderPerBatch={INITIAL_ROWS}
          windowSize={5}
          // Off: detaching off-screen tiles natively saves little at this window size and is a known source of Fabric mount crashes.
          removeClippedSubviews={false}
          // The first tap on a tile must select it even while the search keyboard is up.
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          style={{ flex: 1, borderRadius: radius.md }}
          contentContainerStyle={{ paddingHorizontal: spacing.s3, paddingVertical: spacing.s2 }}
          ListEmptyComponent={
            <Text style={[typography.caption, { color: theme.textMuted, textAlign: 'center', padding: spacing.s3 }]}>
              No icons found
            </Text>
          }
        />
      </IconWell>
    </View>
  );
}
