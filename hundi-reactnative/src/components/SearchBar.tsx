// src/components/SearchBar.tsx
// Shared M3 search bar — the RN counterpart of design/hundi_design.pen §27 Search
// (nodes xJBbl / QieQz / EdVqt / XL7ra). One component, four states via props +
// internal focus tracking: idle (search icon + placeholder), active (back
// affordance, live input, clear button), with-results (docked raised panel under
// the bar), and disabled (idle at 0.4 opacity, non-interactive). The pill well is
// a real inset well wrapping a live TextInput — actually editable, never an
// ad-hoc inset pill (mirrors TextField's input conventions).
//
// LAYERED WELL — WHY: like TextField, an inset boxShadow is dropped on Android
// (RN Fabric) whenever the shadow-bearing View RE-COMMITS — every keystroke/blur
// re-renders the bar. So the inset layer must never re-render: it's a module-level
// React.memo background (inset shadow + fill, value-independent) that keystroke
// re-renders skip; the focus ring/glow is a SEPARATE overlay (border + outer glow
// re-commit safely) and the live TextInput sits in a transparent content layer on
// top. See TextField.tsx header for the full rationale.

import { memo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { overlayHexOnColor, radius, spacing, typography, useShadows, useTheme } from '@/theme';

import { Icon } from './Icon';
import { Surface, useSurfaceColor } from './Surface';

type SearchBarProps = {
  /** Controlled text value. */
  value: string;
  /** Called on every keystroke. */
  onChangeText: (t: string) => void;
  /** Empty-state hint inside the pill. */
  placeholder?: string;
  /** Fired when the field gains focus (idle → active). */
  onFocus?: () => void;
  /** Fired when the field loses focus (active → idle). */
  onBlur?: () => void;
  /** Clear button press; defaults to clearing the value. */
  onClear?: () => void;
  /** Back affordance press while focused (e.g. dismiss search mode). */
  onBack?: () => void;
  /** Idle look at 0.4 opacity, non-interactive. */
  disabled?: boolean;
  /** Docked results panel content; rendered in a raised card below when focused. */
  results?: React.ReactNode;
};

// The well height is component-intrinsic per the .pen (56px pill), so it lives
// here rather than in the spacing scale.
const WELL_HEIGHT = 56;
// Tap targets for the back/clear affordances (.pen 36 / 32).
const BACK_TARGET = 36;
const CLEAR_TARGET = 32;

// Recessed well background — inset shadow + same-color fill ONLY, no dynamic
// props. Module-level + React.memo so it renders ONCE and is never re-committed by
// the bar's keystroke/blur re-renders (Android drops inset boxShadow on re-commit).
// The pill radius is constant, so it needs no props at all. The focus ring/glow is
// a separate overlay (see SearchBar) so this layer never changes.
const WellBackground = memo(function WellBackground() {
  const shadows = useShadows();
  const fill = overlayHexOnColor(shadows.insetSurfaceTint, useSurfaceColor());
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        borderRadius: radius.pill,
        backgroundColor: fill,
        boxShadow: shadows.insetMd,
      }}
    />
  );
});

export function SearchBar({
  value,
  onChangeText,
  placeholder = 'Search entries, categories, amounts…',
  onFocus,
  onBlur,
  onClear,
  onBack,
  disabled = false,
  results,
}: SearchBarProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);

  // Active = focused and enabled. Drives the idle↔active swap (search icon →
  // back affordance), the focus ring, and the clear/results affordances.
  const isActive = focused && !disabled;
  const hasText = value.length > 0;
  const showClear = isActive && hasText;
  const showResults = isActive && !!results;

  // Focus ring/glow (active only): a 1.5px accent-soft stroke + the shared
  // `focusRing` glow (accent @ 12%), rendered on a SEPARATE overlay so toggling it
  // never re-commits the memoized inset layer. Outer glow + border re-commit safely.
  const glowColor = theme.focusRing;

  return (
    <View style={{ alignSelf: 'stretch', gap: spacing.s2, opacity: disabled ? 0.4 : 1 }}>
      {/* Well = memoized inset background + (active) ring/glow overlay + content.
          The inset shadow lives ONLY on the memoized WellBackground, so keystroke/
          blur re-renders can't re-commit it (Android drops inset shadows on
          re-commit). Ring/glow is a separate overlay; content is transparent. */}
      <View style={{ position: 'relative', height: WELL_HEIGHT }}>
        <WellBackground />

        {isActive ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              borderRadius: radius.pill,
              borderWidth: 1.5,
              borderColor: theme.accentSoft,
              boxShadow: [{ offsetX: 0, offsetY: 0, blurRadius: 8, color: glowColor }],
            }}
          />
        ) : null}

        {/* Content overlay — in-flow (fills the well), transparent so the recessed
            background reads through. */}
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            // .pen padding: idle [0, s4]; active tightens to [0, s2] to seat the
            // back/clear tap targets. gap s1 between the row pieces when active.
            paddingHorizontal: isActive ? spacing.s2 : spacing.s4,
            gap: isActive ? spacing.s1 : spacing.s3,
          }}
        >
          {/* Leading: search glyph when idle, back affordance when active. */}
          {isActive ? (
            <Pressable
              onPress={onBack}
              disabled={disabled}
              hitSlop={spacing.s1}
              style={({ pressed }) => ({
                width: BACK_TARGET,
                height: BACK_TARGET,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Icon name="arrow_back" size={20} color={theme.textSecondary} />
            </Pressable>
          ) : (
            <Icon name="search" size={20} color={theme.textSecondary} />
          )}

          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={theme.textMuted}
            editable={!disabled}
            onFocus={() => {
              setFocused(true);
              onFocus?.();
            }}
            onBlur={() => {
              setFocused(false);
              onBlur?.();
            }}
            style={[
              typography.body,
              {
                flex: 1,
                color: theme.textPrimary,
                padding: 0, // strip RN's default inner padding so text sits flush
              },
            ]}
          />

          {/* Trailing: clear button, only while active and there's text to clear. */}
          {showClear ? (
            <Pressable
              onPress={onClear ?? (() => onChangeText(''))}
              disabled={disabled}
              hitSlop={spacing.s1}
              style={({ pressed }) => ({
                width: CLEAR_TARGET,
                height: CLEAR_TARGET,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Icon name="close" size={20} color={theme.textSecondary} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Docked results panel — a raised card below the bar while focused. */}
      {showResults ? (
        <Surface elevation="raised" radius={radius.lg} color={theme.background}>
          {results}
        </Surface>
      ) : null}
    </View>
  );
}
