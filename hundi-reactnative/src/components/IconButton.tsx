// src/components/IconButton.tsx
// Circular icon button, mirroring design/hundi_design.pen §11. Three variants:
//   standard → raised neumorphic, body-text icon (low-priority actions)
//   filled   → invested gradient, white icon (the one primary action)
//   toggle   → self-managed selected state, crossfades standard↔filled
// Five diameters; icon ≈ 42% of the diameter.

import { useState } from 'react';

import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, View } from 'react-native';

import { brandGradients, radius, useShadows, useTheme } from '@/theme';

import { Icon } from './Icon';
import { useSurfaceColor } from './Surface';

export type IconButtonVariant = 'standard' | 'filled' | 'toggle';
export type IconButtonSize = 'xxs' | 'xs' | 'sm' | 'md' | 'lg';

// diameter / icon size per size (icon ≈ 42% of diameter, from the .pen).
const SIZES: Record<IconButtonSize, { diameter: number; icon: number }> = {
  xxs: { diameter: 28, icon: 12 },
  xs: { diameter: 36, icon: 15 },
  sm: { diameter: 40, icon: 17 },
  md: { diameter: 48, icon: 20 },
  lg: { diameter: 56, icon: 24 },
};

type IconButtonProps = {
  /** Material Symbols Rounded ligature. */
  name: string;
  onPress?: () => void;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  /** For `toggle`: controlled selected state. Omit to let it self-manage. */
  selected?: boolean;
  /** For `toggle`: initial state when self-managing (uncontrolled). */
  defaultSelected?: boolean;
  disabled?: boolean;
};

export function IconButton({
  name,
  onPress,
  variant = 'standard',
  size = 'md',
  selected,
  defaultSelected = false,
  disabled = false,
}: IconButtonProps) {
  const theme = useTheme();
  const shadows = useShadows();
  // Fill matches the surface the button sits on (page bg, or a card/bar's surface),
  // so the press carves cleanly into it — raised at rest, inset well on press.
  const surround = useSurfaceColor();
  const { diameter, icon } = SIZES[size];
  const [internalOn, setInternalOn] = useState(defaultSelected);

  // `filled` is always on; `toggle` follows controlled prop or its own state.
  const isOn = variant === 'filled' || (variant === 'toggle' && (selected ?? internalOn));

  const base = {
    width: diameter,
    height: diameter,
    borderRadius: radius.pill,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };

  const handlePress = () => {
    if (variant === 'toggle' && selected === undefined) setInternalOn((v) => !v);
    onPress?.();
  };

  return (
    <Pressable onPress={handlePress} disabled={disabled}>
      {({ pressed }) => {
        const active = pressed && !disabled;

        // On (filled / toggled-on): gradient + white icon, raised-sm, scales on press.
        if (isOn) {
          return (
            <LinearGradient
              // collapsable={false}: the press-state scale must not flip Fabric view flattening — a native re-parent that lands with a screen pop crashes the unmount (F-56).
              collapsable={false}
              colors={brandGradients.indigo}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={[
                base,
                { boxShadow: shadows.raisedSm, opacity: disabled ? 0.4 : 1, transform: active ? [{ scale: 0.94 }] : [] },
              ]}
            >
              <Icon name={name} size={icon} color="#FFFFFF" />
            </LinearGradient>
          );
        }

        // Off (standard / toggled-off): raised neumorphic, raised↔inset on press.
        return (
          <View
            style={[
              base,
              {
                backgroundColor: surround,
                boxShadow: active ? shadows.insetMd : shadows.raised,
                opacity: disabled ? 0.4 : 1,
              },
            ]}
          >
            <Icon name={name} size={icon} color={theme.textPrimary} />
          </View>
        );
      }}
    </Pressable>
  );
}
