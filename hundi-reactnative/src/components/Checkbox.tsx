// src/components/Checkbox.tsx
// Tri-state checkbox — the square sibling of Radio (.pen §22, refs
// checkbox-unchecked/checked/indeterminate). ONE component renders all three
// M3 states from the `value` prop: unchecked is a square inset neumorphic well;
// checked/indeterminate are a square accent-gradient surface + glow + accent
// border ring, carrying a white "check" or "remove" (dash) glyph. The whole row
// (control + optional label/helper) is the tap target with raised→press-dim
// feedback (see the pressed-state rule). Parent/child tri-state logic is the
// caller's job — this component just renders whatever `value` it's given.

import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, Text, View } from 'react-native';

import { brandGlow, brandGradients, radius, spacing, typography, useShadows, useTheme } from '@/theme';

import { Icon } from './Icon';

type CheckboxProps = {
  /** Tri-state value: true (checked), false (unchecked), or 'indeterminate'. */
  value: boolean | 'indeterminate';
  /** Fired on tap. Indeterminate resolves to checked (true). */
  onChange: (next: boolean) => void;
  disabled?: boolean;
  /** Optional trailing label. */
  label?: string;
  /** Optional sub-label under the label (muted). */
  helper?: string;
};

const CONTROL_SIZE = 22; // matches Radio's diameter so the two controls align
const GLYPH_SIZE = 16; // check / dash glyph inside the box

export function Checkbox({ value, onChange, disabled = false, label, helper }: CheckboxProps) {
  const theme = useTheme();
  const shadows = useShadows();

  const filled = value === true || value === 'indeterminate';

  return (
    <Pressable
      // Tapping while indeterminate resolves to checked; otherwise toggle.
      onPress={() => onChange(value === true ? false : true)}
      disabled={disabled}
    >
      {({ pressed }) => {
        const active = pressed && !disabled;
        return (
          <View
            // collapsable={false}: the press-state opacity dim must not flip Fabric view flattening — a native re-parent that lands with a screen pop crashes the unmount (F-56).
            collapsable={false}
            style={{
              flexDirection: 'row',
              alignItems: label ? 'flex-start' : 'center',
              gap: spacing.s3,
              opacity: disabled ? 0.4 : active ? 0.6 : 1,
            }}
          >
            {/* Control — checked/indeterminate: accent-gradient surface + glow +
                accent ring carrying a white glyph. Unchecked: square inset well. */}
            {filled ? (
              <LinearGradient
                colors={brandGradients.indigo}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={{
                  width: CONTROL_SIZE,
                  height: CONTROL_SIZE,
                  marginTop: label ? 2 : 0,
                  borderRadius: radius.sm,
                  borderWidth: 2,
                  borderColor: theme.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: [
                    ...shadows.raisedSm,
                    { offsetX: 0, offsetY: 4, blurRadius: 18, color: brandGlow },
                  ],
                }}
              >
                {/* "remove" is the M3 dash for the parent-mixed state. */}
                <Icon name={value === 'indeterminate' ? 'remove' : 'check'} size={GLYPH_SIZE} color="#FFFFFF" />
              </LinearGradient>
            ) : (
              <View
                style={{
                  width: CONTROL_SIZE,
                  height: CONTROL_SIZE,
                  marginTop: label ? 2 : 0,
                  borderRadius: radius.sm,
                  backgroundColor: theme.background,
                  boxShadow: shadows.insetSm,
                }}
              />
            )}

            {/* text-col — label (mirrors Radio's title) + optional muted helper. */}
            {label ? (
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  style={[
                    typography.body,
                    { fontFamily: typography.label.fontFamily, color: theme.textPrimary },
                  ]}
                >
                  {label}
                </Text>
                {helper ? (
                  <Text style={[typography.caption, { color: theme.textSecondary }]}>{helper}</Text>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      }}
    </Pressable>
  );
}
