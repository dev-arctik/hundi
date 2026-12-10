// src/components/Button.tsx
// Hundi's primary action — pill button in four variants × three sizes, mirroring
// design/hundi_design.pen §10. Each variant carries its own press feedback:
//   primary  → invested gradient + indigo glow, scales down on press
//   secondary→ raised neumorphic, raised↔inset on press
//   danger   → raised neumorphic + red label, raised↔inset on press
//   ghost    → no chrome, dims on press

import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, Text, View } from 'react-native';

import { brandGlow, brandGradients, fonts, radius, spacing, useShadows, useTheme } from '@/theme';

import { Icon } from './Icon';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

// height / horizontal padding / label size per size (from the .pen).
const SIZES: Record<ButtonSize, { height: number; paddingH: number; fontSize: number }> = {
  sm: { height: 32, paddingH: 16, fontSize: 12 },
  md: { height: 44, paddingH: 24, fontSize: 14 },
  lg: { height: 56, paddingH: 32, fontSize: 16 },
};

type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Leading Material Symbols Rounded ligature, e.g. "add". */
  icon?: string;
  /** Ghost only — label in textSecondary instead of accent, for de-emphasized
      actions (e.g. a Cancel sitting next to an accent OK). */
  muted?: boolean;
  disabled?: boolean;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  muted = false,
  disabled = false,
}: ButtonProps) {
  const theme = useTheme();
  const shadows = useShadows();
  const { height, paddingH, fontSize } = SIZES[size];

  const textColor =
    variant === 'primary'
      ? '#FFFFFF'
      : variant === 'secondary'
        ? theme.textPrimary
        : variant === 'danger'
          ? theme.red
          : muted
            ? theme.textSecondary // muted ghost — de-emphasized Cancel
            : theme.accent; // ghost

  const base = {
    height,
    paddingHorizontal: paddingH,
    borderRadius: radius.pill,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: spacing.s2,
  };

  const inner = (
    <>
      {icon ? <Icon name={icon} size={fontSize + 4} color={textColor} /> : null}
      <Text style={{ fontFamily: fonts.interSemiBold, fontSize, color: textColor }}>{label}</Text>
    </>
  );

  return (
    <Pressable onPress={onPress} disabled={disabled}>
      {({ pressed }) => {
        const active = pressed && !disabled;

        // Primary — gradient + raised-sm + indigo glow; scales down on press.
        if (variant === 'primary') {
          return (
            <LinearGradient
              // collapsable={false}: the press-state scale must not flip Fabric view flattening — a native re-parent that lands with a screen pop crashes the unmount (F-56).
              collapsable={false}
              colors={brandGradients.indigo}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={[
                base,
                {
                  boxShadow: [
                    ...shadows.raisedSm,
                    { offsetX: 0, offsetY: 4, blurRadius: 18, color: brandGlow },
                  ],
                  opacity: disabled ? 0.5 : 1,
                  transform: active ? [{ scale: 0.97 }] : [],
                },
              ]}
            >
              {inner}
            </LinearGradient>
          );
        }

        // Ghost — no chrome; dims on press.
        if (variant === 'ghost') {
          return (
            <View
              // collapsable={false}: the press-state opacity dim must not flip Fabric view flattening — a native re-parent that lands with a screen pop crashes the unmount (F-56).
              collapsable={false}
              style={[base, { opacity: disabled ? 0.4 : active ? 0.55 : 1 }]}
            >
              {inner}
            </View>
          );
        }

        // Secondary & danger — raised neumorphic; raised↔inset on press.
        return (
          <View
            style={[
              base,
              {
                backgroundColor: theme.background,
                boxShadow: active ? shadows.insetMd : shadows.raised,
                opacity: disabled ? 0.5 : 1,
              },
            ]}
          >
            {inner}
          </View>
        );
      }}
    </Pressable>
  );
}
