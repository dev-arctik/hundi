// src/components/ListItem.tsx
// Generic neumorphic list row — mirrors design/hundi_design.pen §26 (node rVuOo)
// and the entry-row (ezfaq). One component, all variants via props (line count is
// inferred from which of supporting / supporting2 are passed):
//   1-line → headline + trailing chevron (settings nav)
//   2-line → headline + supporting + trailing amount (entry with metadata)
//   3-line → headline + supporting + supporting2 + chevron (profile)
// States: selected (accent-tinted backdrop) and disabled (dim + inert).
// variant="actionNeeded" → the Home "Action Needed" pending-confirmation row
//   (.pen G3ow2P / zcEBF): the entry-row rendered as a raised card with an amber
//   ($amber-top, 2 px) stroke; icon + trailing amount inherit the amber hue.
// Tappable rows get raised→inset press feedback per Hundi convention.

import { Fragment, ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { brandGradients, radius, spacing, typography, useShadows, useTheme } from '@/theme';

import { Icon } from './Icon';
import { Surface } from './Surface';

// Constant amber top-stop (#F59E0B) = the .pen's $amber-top. Used as a constant
// brand hue (NOT theme.amber, which flips per mode) for the action-needed stroke,
// icon, and amount — mirrors how Home uses brandGradients.red[0] for expenses.
const AMBER_TOP = brandGradients.amber[0];

export type ListItemVariant = 'default' | 'actionNeeded';

type ListItemProps = {
  /** Leading Material Symbols Rounded ligature, shown in an inset tile. */
  icon?: string;
  /** Color for the leading icon. Defaults to theme.textSecondary (amber in actionNeeded). */
  iconColor?: string;
  /** Primary line. */
  headline: string;
  /** Second line (makes it a 2-line row). */
  supporting?: string;
  /**
   * Second line as SEPARATE meta pieces ("Food", "GPay", "Jul 1") rendered as a
   * wrapping flex row with · separators — each piece wraps to the next line as
   * a WHOLE unit instead of word-wrapping into clumps (entry rows use this).
   * Takes precedence over `supporting` when non-empty.
   */
  supportingParts?: string[];
  /** Color for the supporting line. Defaults to theme.textSecondary (e.g. amber for a paused recurring's "Paused · …"). */
  supportingColor?: string;
  /** Third line (makes it a 3-line row). */
  supporting2?: string;
  /** Right-aligned amount/value text (e.g. "− ₹2,400"). Mutually exclusive with the chevron. */
  trailing?: string;
  /** Color for the trailing amount. Defaults to theme.textPrimary (amber in actionNeeded). */
  trailingColor?: string;
  /**
   * Custom trailing element (e.g. a radio control on the Currency picker rows,
   * the .pen W6nDK with a radio in its HZz4m slot). Takes precedence over the
   * chevron/pill; `trailing` amount text still wins if both are set.
   */
  trailingNode?: ReactNode;
  /**
   * Small muted capsule on the right (e.g. "Soon") marking a not-yet-built
   * destination. Mirrors the kit's inset chip; pairs with disabled rows so the
   * row reads as complete but inert. Lower priority than trailing/trailingNode.
   */
  trailingPill?: string;
  /** Show a trailing chevron (navigation affordance). Ignored if `trailing` is set. */
  chevron?: boolean;
  /** Accent-tinted backdrop for the current/active row. */
  selected?: boolean;
  disabled?: boolean;
  /**
   * Visual treatment. 'actionNeeded' renders the row as a raised card with an
   * amber 2 px stroke (the Home pending-confirmation surface, .pen zcEBF): the
   * icon + trailing amount default to amber unless an explicit color is passed.
   */
  variant?: ListItemVariant;
  onPress?: () => void;
};

export function ListItem({
  icon,
  iconColor,
  headline,
  supporting,
  supportingParts,
  supportingColor,
  supporting2,
  trailing,
  trailingColor,
  trailingNode,
  trailingPill,
  chevron,
  selected = false,
  disabled = false,
  variant = 'default',
  onPress,
}: ListItemProps) {
  const theme = useTheme();
  const shadows = useShadows();

  const isAction = variant === 'actionNeeded';
  // In the action-needed variant the icon + amount take the amber hue by default
  // (the .pen recolors both to $amber-top); explicit *Color props still win.
  const resolvedIconColor = iconColor ?? (isAction ? AMBER_TOP : theme.textSecondary);
  const resolvedTrailingColor = trailingColor ?? (isAction ? AMBER_TOP : theme.textPrimary);

  const body = (pressed: boolean) => {
    const active = pressed && !disabled;

    // Action-needed rows ARE a raised amber-stroked card (.pen ezfaq + zcEBF
    // overrides): bg-elevated surface, medium radius, raised shadow, 2 px amber
    // border, generous [s3, s4] padding. On press they recess into an inset well.
    if (isAction) {
      // Raised amber-stroked card at rest. On press it RECEDES via a rounded
      // darker backdrop (theme.background) rather than an inset boxShadow —
      // RN-Android renders inset shadows as sharp rectangles that ignore
      // borderRadius and can't be clipped, so a shadow-carve would show square
      // corners. Dropping the raised shadow + darkening the bg reads as pressed.
      return (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.s3,
            paddingVertical: spacing.s3,
            paddingHorizontal: spacing.s4,
            borderRadius: radius.md,
            backgroundColor: active ? theme.background : theme.surface,
            borderWidth: 2,
            borderColor: AMBER_TOP,
            boxShadow: active ? undefined : shadows.raised,
            opacity: disabled ? 0.4 : 1,
            alignSelf: 'stretch',
          }}
        >
          {renderRow(resolvedIconColor, resolvedTrailingColor)}
        </View>
      );
    }

    // Default flat row. Selected rows carry an accent-tinted backdrop. On press
    // the row recedes via a rounded DARKER backdrop (theme.background sits below
    // the card surface). We deliberately avoid an inset boxShadow for the press:
    // RN-Android draws inset shadows as sharp rectangles that ignore borderRadius
    // and can't be clipped, so a shadow-carve shows square corners. A rounded
    // background always honors the radius.
    const backgroundColor = active
      ? theme.background
      : selected
        ? theme.accent + '14' // 8% accent tint — matches .pen #8B8FFF14
        : undefined;

    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.s3,
          paddingVertical: 10,
          paddingHorizontal: spacing.s2,
          borderRadius: radius.md,
          backgroundColor,
          opacity: disabled ? 0.4 : 1,
          alignSelf: 'stretch',
        }}
      >
        {renderRow(resolvedIconColor, resolvedTrailingColor)}
      </View>
    );
  };

  // The shared leading-icon / text-column / trailing structure, parameterized by
  // the resolved icon + trailing colors (so both variants share one layout).
  function renderRow(iconC: string, trailingC: string) {
    return (
      <>
        {icon ? (
          // Leading icon sits in a real neumorphic INSET well (carved into the row
          // surface) — at 40px it's large enough for a readable inner shadow, so we
          // use Surface elevation="insetSm" rather than the flat insetFill fallback
          // (that fallback is only for ≤20px tiles, per shadows.ts).
          <Surface
            elevation="insetSm"
            radius={radius.sm}
            style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon name={icon} size={20} color={iconC} />
          </Surface>
        ) : null}

        <View style={{ flex: 1 }}>
          <Text style={[typography.body, { fontFamily: typography.label.fontFamily, color: theme.textPrimary }]}>
            {headline}
          </Text>
          {supportingParts && supportingParts.length > 0 ? (
            // Element-level wrap: each meta piece is its own Text so a long
            // category moves to the next line as a unit (flexWrap), with ·
            // separators between pieces — never mid-phrase word soup.
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.s1 }}>
              {supportingParts.map((part, i) => (
                <Fragment key={`${part}-${i}`}>
                  {i > 0 ? (
                    <Text style={[typography.caption, { color: supportingColor ?? theme.textSecondary }]}>·</Text>
                  ) : null}
                  <Text style={[typography.caption, { color: supportingColor ?? theme.textSecondary }]}>{part}</Text>
                </Fragment>
              ))}
            </View>
          ) : supporting ? (
            <Text style={[typography.caption, { color: supportingColor ?? theme.textSecondary }]}>{supporting}</Text>
          ) : null}
          {supporting2 ? (
            <Text style={[typography.caption, { color: theme.textSecondary }]}>{supporting2}</Text>
          ) : null}
        </View>

        {trailing ? (
          <Text
            style={[
              typography.caption,
              { fontFamily: typography.overline.fontFamily, color: trailingC },
            ]}
          >
            {trailing}
          </Text>
        ) : trailingNode ? (
          trailingNode
        ) : trailingPill ? (
          // Inset muted capsule (e.g. "Soon") — carved into the surface, hue-muted.
          <View
            style={{
              borderRadius: radius.pill,
              backgroundColor: shadows.insetFill,
              paddingVertical: 4,
              paddingHorizontal: spacing.s3,
            }}
          >
            <Text
              style={[
                typography.labelSm,
                { color: theme.textMuted, letterSpacing: 0.5, fontFamily: typography.label.fontFamily },
              ]}
            >
              {trailingPill}
            </Text>
          </View>
        ) : chevron ? (
          <Icon name="chevron_right" size={22} color={theme.textSecondary} />
        ) : null}
      </>
    );
  }

  // Non-tappable rows render flat; tappable rows get pressed-state feedback.
  if (!onPress || disabled) {
    return body(false);
  }
  return (
    <Pressable onPress={onPress} disabled={disabled} style={{ alignSelf: 'stretch' }}>
      {({ pressed }) => body(pressed)}
    </Pressable>
  );
}
