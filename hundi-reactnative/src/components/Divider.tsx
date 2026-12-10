// src/components/Divider.tsx
// Hairline separators — mirrors design/hundi_design.pen §25 (node EgNJs). One
// component, all variants via props:
//   horizontal (default) → full-width 1px line
//   horizontal + inset    → 16px left indent (aligns under list-item text)
//   horizontal + middle   → 16px indent both sides (groups within a card)
//   vertical              → 1px-wide line, fixed height (between inline content)
//   label="OR"            → line / centred overline label / line ("or" rows,
//                           date-group headers)
// The line color is theme.borderSoft (#A0A4B81A dark) so it theme-flips.

import { Text, View } from 'react-native';

import { spacing, typography, useTheme } from '@/theme';

type DividerProps = {
  /** Line direction. Vertical needs a `height`. Defaults to horizontal. */
  orientation?: 'horizontal' | 'vertical';
  /** Horizontal only. inset = 16px left; middle = 16px both sides. */
  inset?: 'none' | 'left' | 'middle';
  /** Centred label between two line segments (e.g. "OR", "APRIL 2026"). */
  label?: string;
  /** Vertical only — line length in px. Defaults to 16. */
  height?: number;
};

export function Divider({ orientation = 'horizontal', inset = 'none', label, height = 16 }: DividerProps) {
  const theme = useTheme();

  // Vertical hairline — 1px wide, fixed height, for inline content separation.
  if (orientation === 'vertical') {
    return <View style={{ width: 1, height, backgroundColor: theme.borderSoft }} />;
  }

  // Labelled divider — line / label / line, all centred.
  if (label) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s3 }}>
        <View style={{ flex: 1, height: 1, backgroundColor: theme.borderSoft }} />
        <Text style={[typography.overline, { color: theme.textSecondary }]}>{label}</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: theme.borderSoft }} />
      </View>
    );
  }

  // Horizontal line, optionally indented. inset → left only; middle → both sides.
  const paddingLeft = inset === 'left' || inset === 'middle' ? spacing.s4 : 0;
  const paddingRight = inset === 'middle' ? spacing.s4 : 0;

  return (
    <View style={{ paddingLeft, paddingRight }}>
      <View style={{ height: 1, backgroundColor: theme.borderSoft }} />
    </View>
  );
}
