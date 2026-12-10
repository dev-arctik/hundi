// src/components/Logo.tsx
// Hundi's logo mark — three gradient pills (spent red, invested indigo, saved
// gold) in width ratio 60:36:24, capsule radius scaling with each pill's width.
// Every dimension derives from a single `height`, so the mark stays in exact
// proportion at any size. Mirrors the four sizes in design/hundi_design.pen §09
// (Logo xs/sm/md/lg → heights 24/48/84/128).

import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

import { brandGradients } from '@/theme';

export type LogoSize = 'xs' | 'sm' | 'md' | 'lg';

const HEIGHTS: Record<LogoSize, number> = { xs: 24, sm: 48, md: 84, lg: 128 };

// Bar widths + gap as fractions of height, taken from Logo md (40/24/16, gap 8
// over height 84). These hold the 60:36:24 ratio at every size.
const RATIO = { red: 40 / 84, indigo: 24 / 84, gold: 16 / 84, gap: 8 / 84 };

type LogoProps = {
  /** A named kit size, or a custom pixel height. Defaults to "md" (84px). */
  size?: LogoSize | number;
};

export function Logo({ size = 'md' }: LogoProps) {
  const height = typeof size === 'number' ? size : HEIGHTS[size];
  const bars = [
    { width: height * RATIO.red, colors: brandGradients.red },
    { width: height * RATIO.indigo, colors: brandGradients.indigo },
    { width: height * RATIO.gold, colors: brandGradients.amber },
  ];

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', height, gap: height * RATIO.gap }}>
      {bars.map((bar) => (
        <LinearGradient
          key={bar.colors[0]}
          colors={bar.colors}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }} // vertical: top color → bottom color
          style={{ width: bar.width, height, borderRadius: 999 }} // 999 → true pill at any width
        />
      ))}
    </View>
  );
}
