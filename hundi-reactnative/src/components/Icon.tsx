// src/components/Icon.tsx
// Hundi's icon — Material Symbols Rounded, rendered via ligatures. Pass the
// Material Symbols name (e.g. "savings", "trending_up") and the font turns it
// into the glyph. Rounded style harmonises with the neumorphic curves; this is
// the RN counterpart of Flutter's Symbols.*_rounded. Mirrors .pen §08.

import { Text, TextStyle } from 'react-native';

import { fonts, useTheme } from '@/theme';

type IconProps = {
  /** Material Symbols Rounded ligature, e.g. "home", "arrow_downward". */
  name: string;
  /** Glyph size in px (square). Defaults to 24. */
  size?: number;
  /** Defaults to the active theme's primary text color. */
  color?: string;
  style?: TextStyle;
};

export function Icon({ name, size = 24, color, style }: IconProps) {
  const theme = useTheme();
  return (
    <Text
      allowFontScaling={false} // icons are layout, not body text — don't let a11y scaling distort them
      style={[
        {
          fontFamily: fonts.icon,
          fontSize: size,
          lineHeight: size,
          width: size,
          height: size,
          color: color ?? theme.textPrimary,
          textAlign: 'center',
          textAlignVertical: 'center', // Android: center the glyph in its box
          includeFontPadding: false, // Android: drop the extra font metrics padding
        },
        style,
      ]}
    >
      {name}
    </Text>
  );
}
