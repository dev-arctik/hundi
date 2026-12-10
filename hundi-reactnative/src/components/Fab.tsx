// src/components/Fab.tsx
// Floating action button, mirroring design/hundi_design.pen §12. Always the
// invested gradient with an indigo accent glow that lifts it off the scaffold.
//   regular  → circular, icon only (the global "+" trigger)
//   extended → pill with icon + label (pass `label`)
// Scales down on press.

import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, Text } from 'react-native';

import { brandGlow, brandGradients, fonts, radius, useShadows } from '@/theme';

import { Icon } from './Icon';

export type FabSize = 'sm' | 'md' | 'lg';

// Per size, from the .pen: regular (circular) diameter/icon + raised base, and
// extended (pill) height/padding/gap/icon/label. Extended always uses `raised`.
type FabSpec = {
  diameter: number;
  icon: number;
  base: 'raisedSm' | 'raised';
  extHeight: number;
  extPaddingH: number;
  extGap: number;
  extIcon: number;
  extFont: number;
};

const SIZES: Record<FabSize, FabSpec> = {
  sm: { diameter: 44, icon: 20, base: 'raisedSm', extHeight: 48, extPaddingH: 16, extGap: 8, extIcon: 18, extFont: 13 },
  md: { diameter: 60, icon: 26, base: 'raised', extHeight: 56, extPaddingH: 24, extGap: 10, extIcon: 20, extFont: 14 },
  lg: { diameter: 80, icon: 36, base: 'raised', extHeight: 64, extPaddingH: 24, extGap: 12, extIcon: 24, extFont: 16 },
};

type FabProps = {
  /** Material Symbols Rounded ligature. */
  icon: string;
  onPress?: () => void;
  size?: FabSize;
  /** When provided, renders the extended (pill + label) FAB. */
  label?: string;
};

export function Fab({ icon, onPress, size = 'md', label }: FabProps) {
  const shadows = useShadows();
  const spec = SIZES[size];
  const extended = label != null;

  // Raised pair + the strong indigo glow (y+8, blur 24) that floats the FAB.
  // Extended always uses the `raised` base; regular uses the size's own base.
  const baseShadow = extended ? shadows.raised : shadows[spec.base];
  const boxShadow = [...baseShadow, { offsetX: 0, offsetY: 8, blurRadius: 24, color: brandGlow }];

  const shape = extended
    ? { height: spec.extHeight, paddingHorizontal: spec.extPaddingH, gap: spec.extGap, flexDirection: 'row' as const }
    : { width: spec.diameter, height: spec.diameter };

  return (
    <Pressable onPress={onPress}>
      {({ pressed }) => (
        <LinearGradient
          // collapsable={false}: the press-state scale must not flip Fabric view flattening — a native re-parent that lands with a screen pop crashes the unmount (F-56).
          collapsable={false}
          colors={brandGradients.indigo}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={[
            {
              borderRadius: radius.pill,
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow,
              transform: pressed ? [{ scale: 0.95 }] : [],
            },
            shape,
          ]}
        >
          <Icon name={icon} size={extended ? spec.extIcon : spec.icon} color="#FFFFFF" />
          {extended ? (
            <Text style={{ fontFamily: fonts.interSemiBold, fontSize: spec.extFont, color: '#FFFFFF' }}>
              {label}
            </Text>
          ) : null}
        </LinearGradient>
      )}
    </Pressable>
  );
}
