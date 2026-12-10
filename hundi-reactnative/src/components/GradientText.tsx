// src/components/GradientText.tsx
// Text filled with a gradient (the indigo brand gradient by default). RN can't
// paint text with a gradient directly, so we mask a LinearGradient with the
// text shape: the text defines WHERE to draw, the gradient defines the color.

import MaskedView from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import { Text, TextStyle } from 'react-native';

import { brandGradients } from '@/theme';

type GradientTextProps = {
  children: string;
  style?: TextStyle;
  /** Gradient stops, top → bottom. Defaults to the invested (indigo) brand gradient. */
  colors?: readonly [string, string, ...string[]];
};

export function GradientText({
  children,
  style,
  colors = brandGradients.indigo,
}: GradientTextProps) {
  return (
    <MaskedView maskElement={<Text style={style}>{children}</Text>}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }}>
        {/* Invisible copy sizes the gradient to exactly fit the text. */}
        <Text style={[style, { opacity: 0 }]}>{children}</Text>
      </LinearGradient>
    </MaskedView>
  );
}
