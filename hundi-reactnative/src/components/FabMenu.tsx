// src/components/FabMenu.tsx
// Expanding FAB menu — the global "+" trigger that opens a vertical stack of
// action pills (e.g. Investment / Savings / Expense) above it, and turns into an
// "X" to close. Mirrors the fab-menu-open composition in design/hundi_design.pen
// §12. Tap the trigger to toggle.

import { useState } from 'react';

import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, Text, View } from 'react-native';

import { brandGlow, brandGradients, fonts, radius, spacing, useShadows } from '@/theme';

import { Icon } from './Icon';

export type FabMenuItem = {
  /** Material Symbols Rounded ligature. */
  icon: string;
  label: string;
  onPress?: () => void;
  /** Dimmed + inert pill (e.g. "New Piggy" before the piggy feature lands). */
  disabled?: boolean;
};

/** Which edge the trigger + popped-up items align to — match the FAB's corner.
 *  start = bottom-left FAB · end = bottom-right FAB · center = centered. */
export type FabMenuAlign = 'start' | 'center' | 'end';

const CROSS_AXIS: Record<FabMenuAlign, 'flex-start' | 'center' | 'flex-end'> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
};

type FabMenuProps = {
  items: FabMenuItem[];
  align?: FabMenuAlign;
  /** Controlled open state. Omit for the self-managed (uncontrolled) mode. */
  open?: boolean;
  /** Notified when the trigger toggles — drive an external scrim from this. */
  onOpenChange?: (open: boolean) => void;
};

export function FabMenu({ items, align = 'start', open: openProp, onOpenChange }: FabMenuProps) {
  const shadows = useShadows();
  // Two-mode: controlled when `open` is passed, else self-managed local state.
  const [openInternal, setOpenInternal] = useState(false);
  const open = openProp ?? openInternal;
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setOpenInternal(next);
    onOpenChange?.(next);
  };
  const glow = { offsetX: 0, offsetY: 8, blurRadius: 24, color: brandGlow };

  return (
    <View style={{ alignItems: CROSS_AXIS[align], gap: spacing.s3 }}>
      {/* Action pills — only while open, stacked above the trigger */}
      {open &&
        items.map((item) => (
          <Pressable key={item.label} onPress={item.disabled ? undefined : item.onPress} disabled={item.disabled}>
            {({ pressed }) => (
              <LinearGradient
                // collapsable={false}: the press-state opacity dip must not flip Fabric view flattening — a native re-parent that lands with a screen pop crashes the unmount (F-56).
                collapsable={false}
                colors={brandGradients.indigo}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingVertical: spacing.s3,
                  paddingHorizontal: spacing.s4,
                  borderRadius: radius.pill,
                  // Disabled pills dim to 40% (matches the .pen's disabled item);
                  // active pills dip slightly on press.
                  opacity: item.disabled ? 0.4 : pressed ? 0.9 : 1,
                }}
              >
                <Icon name={item.icon} size={20} color="#FFFFFF" />
                <Text style={{ fontFamily: fonts.interSemiBold, fontSize: 14, color: '#FFFFFF' }}>
                  {item.label}
                </Text>
              </LinearGradient>
            )}
          </Pressable>
        ))}

      {/* A little extra breathing room between the pills and the trigger */}
      {open ? <View style={{ height: spacing.s2 }} /> : null}

      {/* The trigger — "+" closed, "×" open */}
      <Pressable onPress={() => setOpen(!open)}>
        {({ pressed }) => (
          <LinearGradient
            // collapsable={false}: the press-state scale must not flip Fabric view flattening — a native re-parent that lands with a screen pop crashes the unmount (F-56).
            collapsable={false}
            colors={brandGradients.indigo}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{
              width: 60,
              height: 60,
              borderRadius: radius.pill,
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: [...shadows.raised, glow],
              transform: pressed ? [{ scale: 0.95 }] : [],
            }}
          >
            <Icon name={open ? 'close' : 'add'} size={26} color="#FFFFFF" />
          </LinearGradient>
        )}
      </Pressable>
    </View>
  );
}
