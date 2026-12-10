// src/components/Chip.tsx
// Hundi's chip — one flexible pill that covers the whole M3-style chip family from
// design/hundi_design.pen §23 (node Xf49q). A chip is a pill with an optional
// leading slot (icon / color-dot / gradient avatar), a label, and an optional
// trailing slot (dropdown arrow / close ×). `variant` picks the resting surface
// treatment; `selected` overrides it with the accent gradient + glow (the core
// toggle axis). Tap-to-toggle option chips get raised↔inset / scale press
// feedback, matching the rest of the kit. Tokens only.

import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, Text, View } from 'react-native';

import { brandGlow, radius, spacing, typography, useShadows, useTheme } from '@/theme';

import { Icon } from './Icon';
import { useSurfaceColor } from './Surface';

// Resting surface treatments (ignored when `selected`):
//   default → raised neutral pill (assist / dropdown / suggestion / unselected)
//   inset   → carved-in well (input chip, embedded info chip)
//   lifted  → raised on the elevated surface color (standalone info badge)
//   add     → accent-tinted, accent text (the "+ Add …" affordance)
export type ChipVariant = 'default' | 'inset' | 'lifted' | 'add';

type ChipProps = {
  label: string;
  /** Leading Material Symbols Rounded ligature. */
  icon?: string;
  /** Leading 8px color dot (bucket filters). Mutually exclusive with `icon`/`avatar`. */
  dotColor?: string;
  /** Leading gradient avatar showing an initial (input chips). */
  avatar?: string;
  /** Trailing affordance: a dropdown caret or a close ×. */
  trailing?: 'dropdown' | 'close';
  variant?: ChipVariant;
  /** Selected state — accent gradient fill + glow, white content. */
  selected?: boolean;
  disabled?: boolean;
  /** Tap handler (toggle the chip). Gives the chip press feedback. */
  onPress?: () => void;
  /** Close handler for the trailing ×. */
  onClose?: () => void;
};

export function Chip({
  label,
  icon,
  dotColor,
  avatar,
  trailing,
  variant = 'default',
  selected = false,
  disabled = false,
  onPress,
  onClose,
}: ChipProps) {
  const theme = useTheme();
  const shadows = useShadows();
  const surround = useSurfaceColor();

  // Content color: white on the selected gradient, accent for the add chip,
  // primary text otherwise.
  const contentColor = selected ? '#FFFFFF' : variant === 'add' ? theme.accent : theme.textPrimary;

  // Avatar / input chips tuck the leading element with all-round 4px padding;
  // the rest use the standard [8,14]. Add chip uses a 4px gap, others 6/8.
  const padding =
    avatar
      ? { padding: spacing.s1 }
      : trailing === 'close'
        ? { paddingVertical: spacing.s2, paddingRight: spacing.s1, paddingLeft: spacing.s4 }
        : { paddingVertical: spacing.s2, paddingHorizontal: 14 };
  const gap = variant === 'add' ? spacing.s1 : icon || dotColor ? 6 : spacing.s2;

  const inner = (
    <>
      {avatar ? (
        <LinearGradient
          colors={[theme.accent, theme.accentSoft]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ width: 18, height: 18, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={[typography.meta, { color: '#FFFFFF' }]}>{avatar.charAt(0)}</Text>
        </LinearGradient>
      ) : dotColor ? (
        <View style={{ width: 8, height: 8, borderRadius: radius.pill, backgroundColor: dotColor }} />
      ) : icon ? (
        <Icon name={icon} size={variant === 'add' ? 14 : 16} color={contentColor} />
      ) : null}

      <Text style={[typography.caption, { color: contentColor, fontFamily: typography.label.fontFamily }]}>
        {label}
      </Text>

      {trailing === 'dropdown' ? (
        <Icon name="arrow_drop_down" size={16} color={contentColor} />
      ) : trailing === 'close' ? (
        <Pressable onPress={onClose} hitSlop={6}>
          <View
            style={{
              width: 16,
              height: 16,
              borderRadius: radius.pill,
              backgroundColor: theme.textSecondary,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="close" size={11} color={theme.background} />
          </View>
        </Pressable>
      ) : null}
    </>
  );

  // Resolve the resting (unselected) surface colors per variant. One material:
  // both raised AND inset chips fill with the surrounding surface — depth comes
  // from the shadow (insetSm carves the inset chip in; the flat insetFill tint
  // is only a ≤20px fallback and a 32px chip renders real inset shadows fine).
  const restBg =
    variant === 'lifted'
      ? theme.surface
      : variant === 'add'
        ? theme.accent + '14' // 8% accent tint — matches .pen #8B8FFF14
        : surround; // default raised + inset carved — both fill with the surround
  const restShadow =
    variant === 'inset' ? shadows.insetSm : variant === 'add' ? undefined : shadows.raisedSm;

  const body = (pressed: boolean) => {
    const active = pressed && !disabled;

    const base = {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap,
      borderRadius: radius.pill,
      opacity: disabled ? 0.4 : 1,
      ...padding,
    };

    // Selected — accent gradient + indigo glow; scales down on press.
    if (selected) {
      return (
        <LinearGradient
          // collapsable={false}: the press-state scale must not flip Fabric view flattening — a native re-parent that lands with a screen pop crashes the unmount (F-56).
          collapsable={false}
          colors={[theme.accent, theme.accentSoft]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            base,
            {
              boxShadow: [{ offsetX: 0, offsetY: 4, blurRadius: 12, color: brandGlow }],
              transform: active ? [{ scale: 0.95 }] : [],
            },
          ]}
        >
          {inner}
        </LinearGradient>
      );
    }

    // Unselected — surface per variant; tappable chips recess into an inset well on
    // press. The fill stays `restBg` (which matches the chip's surrounding surface)
    // and ONLY the shadow flips raised→inset, so the press carves cleanly instead of
    // darkening to the flat insetFill tint (see neu inset-fill principle: depth comes
    // from the inner shadow, not a darker fill).
    return (
      <View
        style={[
          base,
          {
            backgroundColor: restBg,
            boxShadow: active ? shadows.insetSm : restShadow,
          },
        ]}
      >
        {inner}
      </View>
    );
  };

  if (!onPress || disabled) {
    return body(false);
  }
  return (
    <Pressable onPress={onPress} disabled={disabled}>
      {({ pressed }) => body(pressed)}
    </Pressable>
  );
}
