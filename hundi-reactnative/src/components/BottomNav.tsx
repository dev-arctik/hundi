// src/components/BottomNav.tsx
// Primary bottom navigation bar — mirrors design/hundi_design.pen §17 (node
// wH33I). ONE component driven by an `active` prop: the .pen authors 5 separate
// nav-bar refs (Jalei/ocDX8/Ik6uc/kLjRa/O51cD) only because Pencil can't
// parametrize the active tab — here each is a reachable configuration of this
// component. A raised pill houses 5 destinations; the active tab is an inset
// accent well with its label shown, inactive tabs are muted icon-only.

import { Pressable, Text, View } from 'react-native';

import { radius, spacing, typography, useShadows, useTheme } from '@/theme';

import { Icon } from './Icon';
import { Surface, useSurfaceColor } from './Surface';

// The 5 destinations, in bar order, with their Material Symbols Rounded icons.
export type NavTab = 'home' | 'income' | 'spend' | 'invest' | 'save';

const TABS: { key: NavTab; icon: string; label: string }[] = [
  { key: 'home', icon: 'home', label: 'Home' },
  { key: 'income', icon: 'payments', label: 'Income' },
  { key: 'spend', icon: 'shopping_bag', label: 'Spend' },
  { key: 'invest', icon: 'trending_up', label: 'Invest' },
  // money_bag (not savings) — the savings glyph is the piggy-bank icon, reserved
  // for the distinct Piggy Bank feature; the Savings bucket uses money_bag.
  { key: 'save', icon: 'money_bag', label: 'Save' },
];

// One tab. Active = inset accent well with icon + label (ExQ14); inactive =
// muted, icon-only (dKThV — the .pen disables the inactive label).
function NavItem({
  icon,
  label,
  active,
  onPress,
}: {
  icon: string;
  label: string;
  active: boolean;
  onPress?: () => void;
}) {
  const theme = useTheme();
  const shadows = useShadows();
  // The bar pill is a raised Surface; the active well carves into its surface color.
  const surround = useSurfaceColor();

  return (
    // Active tab = compact pill sized to its content; inactive tabs share the rest
    // of the width equally (flex:1). Matches the .pen (active = fit, inactive = fill).
    <Pressable onPress={onPress} style={active ? undefined : { flex: 1 }}>
      {({ pressed }) => (
        <View
          // collapsable={false}: the press-state opacity dim must not flip Fabric view flattening — a native re-parent that lands with a screen pop crashes the unmount (F-56).
          collapsable={false}
          style={{
            // Active = horizontal pill, icon + label side by side (.pen ExQ14, label
            // to the right of the icon); inactive = icon-only.
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: spacing.s1,
            paddingVertical: spacing.s3,
            paddingHorizontal: active ? spacing.s4 : spacing.s2,
            borderRadius: radius.pill,
            // Active tab recesses into an inset well carved into the raised pill.
            // The fill matches the surrounding surface (the pill, via useSurfaceColor)
            // so depth comes purely from the inner shadow — a clean carve, not a
            // darker tinted blob.
            backgroundColor: active ? surround : undefined,
            boxShadow: active ? shadows.insetSm : undefined,
            opacity: !active && pressed ? 0.55 : 1,
          }}
        >
          <Icon name={icon} size={24} color={active ? theme.accent : theme.textSecondary} />
          {/* Only the active tab shows its label (matches the .pen). */}
          {active ? (
            <Text numberOfLines={1} style={[typography.label, { color: theme.accent }]}>
              {label}
            </Text>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

type BottomNavProps = {
  active: NavTab;
  onTabPress?: (tab: NavTab) => void;
};

export function BottomNav({ active, onTabPress }: BottomNavProps) {
  return (
    <Surface
      elevation="raised"
      radius={radius.pill}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.s2,
        padding: spacing.s3,
        alignSelf: 'stretch',
      }}
    >
      {TABS.map((t) => (
        // Key includes the active flag so a tab that changes active state REMOUNTS
        // rather than re-rendering in place. An active item is a fit-content pill
        // (icon + label); an inactive item is an icon-only flex:1 slot. When the
        // SAME persistent BottomNav (now hosted by the tabs navigator) flips a
        // tab's active prop, Yoga fails to re-shrink the formerly-active fit-content
        // node back to its inactive width — it keeps a stale ~120px width that
        // shoves the row right and pushes the last tab off-screen. Remounting on
        // the active flip forces a clean layout (mirrors the old per-screen nav,
        // where each screen mounted its own BottomNav with a fixed active prop).
        <NavItem
          key={`${t.key}:${t.key === active}`}
          icon={t.icon}
          label={t.label}
          active={t.key === active}
          onPress={() => onTabPress?.(t.key)}
        />
      ))}
    </Surface>
  );
}
