// src/components/RadioControl.tsx
// The radio control glyph on its own — an inset neumorphic ring that gains an accent
// border + filled dot when selected. Extracted so the labeled <Radio> row AND
// bespoke pickers that supply their own label (e.g. Settings → Currency rows, where
// the title/supporting come from a ListItem) share ONE control instead of each
// re-implementing the ring/dot + size constants. Mirrors design/hundi_design.pen
// radio-selected (IV3YT) / radio-unselected (L23G2u).

import { View } from 'react-native';

import { radius, useShadows, useTheme } from '@/theme';

import { useSurfaceColor } from './Surface';

// .pen radio diameter + inner filled dot. Exported so callers can reserve space.
export const RADIO_CONTROL_SIZE = 22;
const DOT_SIZE = 10;

export function RadioControl({ selected }: { selected: boolean }) {
  const theme = useTheme();
  const shadows = useShadows();
  // Inset ring carves into whatever surface it sits on (one-material rule) — not a
  // hardcoded token — so it matches the row's background wherever it's used.
  const surround = useSurfaceColor();

  return (
    <View
      style={{
        width: RADIO_CONTROL_SIZE,
        height: RADIO_CONTROL_SIZE,
        borderRadius: radius.pill,
        backgroundColor: surround,
        boxShadow: shadows.insetSm,
        borderWidth: selected ? 2 : 0,
        borderColor: selected ? theme.accent : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {selected ? (
        <View style={{ width: DOT_SIZE, height: DOT_SIZE, borderRadius: radius.pill, backgroundColor: theme.accent }} />
      ) : null}
    </View>
  );
}
