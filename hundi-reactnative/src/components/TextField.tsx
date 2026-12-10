// src/components/TextField.tsx
// Shared neumorphic text field — the RN counterpart of design/hundi_design.pen
// §32 Text fields (node Dzfcr). One component, every variant via props:
// states (default/focused/error/disabled — focus is tracked from the real
// TextInput unless `state` forces it), leading/trailing icon, prefix/suffix,
// multiline, and a "modal" rectangular form-field shape. The well is a real
// inset Surface wrapping a live RN TextInput, so it is actually editable —
// never an ad-hoc inset pill (see editable-amount memory note).
//
// LAYERED STRUCTURE — WHY (Android boxShadow drop-on-re-render fix):
// On Android (RN Fabric / new arch) an inset `boxShadow` is silently DROPPED
// whenever the shadow-bearing View re-COMMITS — e.g. the field re-rendering on
// every keystroke (and the blur after). So the inset layer must never re-render
// at all. Three layers:
//   1. <WellBackground> — the inset boxShadow + tonal recess ONLY. A separate
//      React.memo component with a single stable prop (wellRadius), so a
//      keystroke/blur re-render of TextField does NOT re-render it → its inset
//      shadow survives typing → blur → re-mount. (Just making it a sibling View
//      isn't enough — without memo the parent re-render still re-commits it and
//      drops the shadow. That was the earlier miss: filled fields went flat.)
//   2. ring/glow overlay — the focus/error border + OUTER glow, a separate
//      absolutely-positioned layer. Borders + outer shadows re-commit safely, so
//      this can change on focus/blur without touching layer 1.
//   3. content overlay — the live <TextInput> + icons/prefix/suffix, transparent
//      so the recess reads through.
// Same decoupling principle as the ProgressBar groove (stable inset base + overlay).

import { memo, useState } from 'react';
import { Text, TextInput, TextInputProps, TextStyle, View } from 'react-native';

import { overlayHexOnColor, radius, spacing, typography, useShadows, useTheme } from '@/theme';

import { Icon } from './Icon';
import { useSurfaceColor } from './Surface';

type FieldState = 'default' | 'focused' | 'error' | 'disabled';

type TextFieldProps = {
  /** Uppercase field label above the well. */
  label?: string;
  /** Controlled text value. */
  value?: string;
  /** Called on every keystroke. */
  onChangeText?: (text: string) => void;
  /** Empty-state hint inside the well. */
  placeholder?: string;
  /**
   * Force a visual state. When omitted, focus is derived from the live
   * TextInput; pass 'error' / 'disabled' to drive those states explicitly.
   */
  state?: FieldState;
  /** Helper line below the well (muted). Hidden when `error` is set. */
  helper?: string;
  /** Error line below the well (red); also paints the red ring. */
  error?: string;
  /** Leading Material Symbols Rounded ligature inside the well. */
  leadingIcon?: string;
  /** Trailing Material Symbols Rounded ligature (e.g. password reveal). */
  trailingIcon?: string;
  /** Called when the trailing icon is pressed. */
  onTrailingPress?: () => void;
  /** Static prefix text (e.g. "₹"). */
  prefix?: string;
  /** Static suffix text (e.g. "%"). */
  suffix?: string;
  /** Grow into a taller, lg-radius multiline well. */
  multiline?: boolean;
  /**
   * Rectangular (md-radius) form-field shape used inside modals/sheets, with a
   * smaller label — mirrors the .pen `textfield-modal` variant.
   */
  modal?: boolean;
  /**
   * A NAMED typography.* style ONLY (e.g. typography.h2) for the input text —
   * promotes the digits when the field's value is the hero (confirm-popup
   * amounts). Applied to the prefix/suffix too so "₹" scales with the digits.
   * Never pass a fabricated {fontSize} literal.
   */
  inputTextStyle?: TextStyle;
  /** Render the helper line in textMuted instead of textSecondary (whisper tier). */
  helperMuted?: boolean;
  /** Fired when the field loses focus — e.g. to commit a parsed numeric value. */
  onBlur?: () => void;
} & Pick<TextInputProps, 'keyboardType' | 'secureTextEntry' | 'autoFocus' | 'maxLength'>;

// Recessed well background — the inset shadow + tonal recess ONLY, no value/focus
// props. Module-level + React.memo so it renders ONCE and is never re-committed by
// the field's keystroke/blur re-renders (the trigger for Android's inset-boxShadow
// drop). Its only prop is wellRadius (constant per field), so memo skips every
// parent re-render; it still re-renders on a theme/surround change (context), which
// is correct. Fill + shadow come from the same tokens Surface elevation="insetMd"
// uses, so the look is identical — it just lives in a layer that never re-commits.
const WellBackground = memo(function WellBackground({ wellRadius }: { wellRadius: number }) {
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
        borderRadius: wellRadius,
        backgroundColor: fill,
        boxShadow: shadows.insetMd,
      }}
    />
  );
});

export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  state,
  helper,
  error,
  leadingIcon,
  trailingIcon,
  onTrailingPress,
  prefix,
  suffix,
  multiline = false,
  modal = false,
  inputTextStyle,
  helperMuted = false,
  onBlur,
  keyboardType,
  secureTextEntry,
  autoFocus,
  maxLength,
}: TextFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);

  // Resolve the effective state: explicit prop wins; otherwise an error string
  // implies error, then live focus, else default.
  const resolved: FieldState =
    state ?? (error ? 'error' : focused ? 'focused' : 'default');
  const isDisabled = resolved === 'disabled';
  const isFocused = resolved === 'focused';
  const isError = resolved === 'error';

  // Label color tracks the state (accent on focus, red on error). Modal labels
  // use the smaller labelSm style and a tighter tracking, per the .pen.
  const labelColor = isError ? theme.red : isFocused ? theme.accent : theme.textSecondary;

  // Ring + glow: accent on focus, red on error. The glow is a soft outer
  // boxShadow appended to the inset well.
  const ringColor = isError ? theme.red : theme.accentSoft;
  // Focus glow uses the shared $focus-ring token (accent @ 12%); error keeps the
  // red hue @ 12% (theme-flipping red, no dedicated token).
  const glowColor = isError ? theme.red + '1F' : theme.focusRing;
  const showRing = isFocused || isError;

  const wellRadius = multiline ? radius.lg : modal ? radius.md : radius.pill;
  // .pen padding [vertical, horizontal]: pill 16/24, multiline 16 all, modal 12/16.
  const wellPadV = modal ? spacing.s3 : spacing.s4;
  const wellPadH = modal ? spacing.s4 : multiline ? spacing.s4 : spacing.s5;

  return (
    <View style={{ gap: spacing.s2, alignSelf: 'stretch', opacity: isDisabled ? 0.4 : 1 }}>
      {label ? (
        <Text
          style={[
            modal ? typography.labelSm : typography.caption,
            {
              color: labelColor,
              letterSpacing: modal ? 0.5 : 1,
              fontFamily: typography.label.fontFamily,
            },
          ]}
        >
          {label}
        </Text>
      ) : null}

      {/* Well = memoized inset background + (optional) ring/glow overlay +
          transparent content. The inset shadow lives ONLY on the memoized
          WellBackground (zero dynamic props), so keystroke/blur re-renders can't
          re-commit it and Android can't drop it. The focus/error ring + glow are a
          SEPARATE overlay (border + OUTER glow — no inset, re-commits safely). */}
      <View style={{ position: 'relative' }}>
        <WellBackground wellRadius={wellRadius} />

        {showRing ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              borderRadius: wellRadius,
              borderWidth: 1.5,
              borderColor: ringColor,
              boxShadow: [{ offsetX: 0, offsetY: 0, blurRadius: 8, color: glowColor }],
            }}
          />
        ) : null}

        {/* Content overlay — in-flow (sizes the well), transparent so the recessed
            background reads through. */}
        <View
          style={{
            flexDirection: multiline ? 'column' : 'row',
            alignItems: multiline ? 'stretch' : 'center',
            gap: trailingIcon || prefix || suffix ? spacing.s2 : spacing.s3,
            paddingVertical: wellPadV,
            paddingHorizontal: wellPadH,
          }}
        >
          {leadingIcon ? (
            <Icon name={leadingIcon} size={20} color={theme.textMuted} />
          ) : null}

          {prefix ? (
            // Prefix tracks the input's named style so "₹" scales with the digits.
            // The named style REPLACES body (not layered over it) — body's 21px
            // lineHeight would clip larger styles' descenders (the h2 comma bug).
            <Text style={[inputTextStyle ?? typography.body, { color: theme.textPrimary }]}>
              {prefix}
            </Text>
          ) : null}

          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={theme.textMuted}
            editable={!isDisabled}
            multiline={multiline}
            keyboardType={keyboardType}
            secureTextEntry={secureTextEntry}
            autoFocus={autoFocus}
            maxLength={maxLength}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false);
              onBlur?.();
            }}
            style={[
              // Named style REPLACES body — layering would keep body's 21px
              // lineHeight under a 28px font and clip descenders (the "22.000"
              // comma bug seen on-device).
              inputTextStyle ?? typography.body,
              {
                flex: multiline ? undefined : 1,
                color: theme.textPrimary,
                padding: 0, // strip RN's default inner padding so it sits flush
                // Multiline grows downward; reserve the .pen's 96px well height.
                minHeight: multiline ? 64 : undefined,
                textAlignVertical: multiline ? 'top' : 'center',
              },
            ]}
          />

          {suffix ? (
            <Text style={[inputTextStyle ?? typography.body, { color: theme.textSecondary }]}>
              {suffix}
            </Text>
          ) : null}

          {trailingIcon ? (
            <Icon
              name={trailingIcon}
              size={18}
              color={theme.textSecondary}
              style={onTrailingPress ? { paddingLeft: spacing.s1 } : undefined}
            />
          ) : null}
        </View>
      </View>

      {/* Helper / error line, inset to match the .pen helper-row padding [0,16]. */}
      {error ? (
        <View style={{ paddingHorizontal: spacing.s4 }}>
          <Text style={[typography.caption, { color: theme.red, fontFamily: typography.label.fontFamily }]}>
            {error}
          </Text>
        </View>
      ) : helper ? (
        <View style={{ paddingHorizontal: spacing.s4 }}>
          <Text
            style={[
              typography.caption,
              {
                // Muted tier for whisper-level helpers (confirm-popup prefill note).
                color: helperMuted ? theme.textMuted : theme.textSecondary,
                fontFamily: typography.label.fontFamily,
              },
            ]}
          >
            {helper}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
