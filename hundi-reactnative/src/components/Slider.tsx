// src/components/Slider.tsx
// Hundi's neumorphic continuous slider — mirrors design/hundi_design.pen §28
// (node lCMe5). An inset pill track with a gradient (or solid-hue) fill from 0 to
// the thumb, and a raised circular thumb with a 1.5px accent/hue border ring. The
// thumb is dragged via react-native-gesture-handler + animated with reanimated.
// Parametrized so the Split setter reuses it with a thinner track, smaller thumb,
// and a per-bucket hue color (props: trackHeight / thumbSize / color).

import { useState } from 'react';
import { LayoutChangeEvent, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS, useSharedValue } from 'react-native-reanimated';

import { overlayHexOnColor, radius, useShadows, useTheme } from '@/theme';

import { useSurfaceColor } from './Surface';

type SliderProps = {
  /** Current value (in [min, max]). Controlled. */
  value: number;
  min?: number;
  max?: number;
  /** Fired continuously while dragging with the new clamped value. */
  onChange: (value: number) => void;
  /** Track thickness. Default 8 (§28); split rows use 4. */
  trackHeight?: number;
  /** Thumb diameter. Default 24 (§28); split rows use 16. */
  thumbSize?: number;
  /**
   * Solid hue for the fill + thumb ring (bucket sliders). When omitted the fill
   * is the accent→accentSoft gradient and the ring is the accent (the §28 look).
   */
  color?: string;
  disabled?: boolean;
  /**
   * Track-only / read-only mode: renders the track + active fill (driven by
   * `value`) but NO draggable thumb, and is non-interactive. Used for the
   * derived/locked Expenses split row (mirrors the .pen's disabled Expenses
   * thumb — the track stays visible, only the notch is hidden).
   */
  hideThumb?: boolean;
};

export function Slider({
  value,
  min = 0,
  max = 100,
  onChange,
  trackHeight = 8,
  thumbSize = 24,
  color,
  disabled = false,
  hideThumb = false,
}: SliderProps) {
  const theme = useTheme();
  const shadows = useShadows();
  // Carve the unfilled track into whatever surface the slider sits on (the split
  // card's surface here, page bg at the top level) — same rule as ProgressBar's
  // groove and any Surface inset well.
  const surround = useSurfaceColor();
  // Unfilled track = a true neumorphic GROOVE: the surrounding color with a tonal
  // recess (insetSurfaceTint — transparent in light, a faint sink in dark so the
  // recess still reads on the near-black page), carved by an inner shadow below.
  const grooveFill = overlayHexOnColor(shadows.insetSurfaceTint, surround);

  // Measured track width (px) — the thumb centre travels 0..trackWidth.
  const [trackWidth, setTrackWidth] = useState(0);
  const widthSV = useSharedValue(0);

  const onTrackLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    setTrackWidth(w);
    widthSV.value = w;
  };

  const range = max - min;
  // Fraction of the track the current value occupies (0..1).
  const fraction = range > 0 ? Math.min(Math.max((value - min) / range, 0), 1) : 0;
  // Thumb centre x in px (clamped so the thumb never leaves the track ends).
  const centreX = fraction * trackWidth;

  const emit = (frac: number) => {
    const clamped = Math.min(Math.max(frac, 0), 1);
    onChange(min + clamped * range);
  };

  // Touch (or drag) ANYWHERE on the track: the thumb jumps to the finger's
  // absolute x and follows it — no need to grab the thumb itself. e.x is the
  // touch position within the track, so e.x / width is the fraction.
  // activeOffsetX/failOffsetY let a vertical scroll gesture pass through, and
  // hitSlop enlarges the (thin, 4–8px) track into an easy vertical touch target.
  const pan = Gesture.Pan()
    .enabled(!disabled)
    .activeOffsetX([-6, 6])
    .failOffsetY([-14, 14])
    .hitSlop({ top: 16, bottom: 16 })
    .onUpdate((e) => {
      runOnJS(emit)(widthSV.value > 0 ? e.x / widthSV.value : 0);
    });

  // Pure tap anywhere on the track jumps the thumb there.
  const tap = Gesture.Tap()
    .enabled(!disabled)
    .hitSlop({ top: 16, bottom: 16 })
    .onEnd((e) => {
      runOnJS(emit)(widthSV.value > 0 ? e.x / widthSV.value : 0);
    });

  const gesture = Gesture.Race(tap, pan);

  const fillColor = color ?? null;

  // Track + active fill (+ optional thumb). Shared by the interactive and the
  // read-only (track-only) paths.
  const body = (
    <View
      // Don't let Android view-flatten this View away — it's the GestureDetector's
      // child below, and flattening would detach the slider's pan/tap handlers.
      collapsable={false}
      style={{
        height: thumbSize,
        justifyContent: 'center',
        opacity: disabled ? 0.4 : 1,
      }}
    >
      {/* Inset track — a real neumorphic GROOVE, not a flat insetFill tint. The
          pill container is the clip boundary (overflow hidden) so the groove's inset
          shadow is clipped to the pill on Android (where inset boxShadow otherwise
          paints as a sharp rectangle). Inside it: a full-width recessed base layer,
          then the active fill overlaying it 0 → value — so the inner shadow reads
          only in the unfilled portion. Mirrors ProgressBar's groove exactly. */}
      <View
        onLayout={onTrackLayout}
        style={{
          height: trackHeight,
          borderRadius: radius.pill,
          overflow: 'hidden',
        }}
      >
        {/* Recessed groove — base layer spanning the full track. */}
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            borderRadius: radius.pill,
            backgroundColor: grooveFill,
            boxShadow: shadows.insetXs,
          }}
        />
        {/* Fill from 0 → value, painted over the groove. Solid hue or accent gradient. */}
        {fillColor ? (
          <View
            style={{
              width: centreX,
              height: '100%',
              borderRadius: radius.pill,
              backgroundColor: fillColor,
            }}
          />
        ) : (
          <LinearGradient
            colors={[theme.accent, theme.accentSoft]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ width: centreX, height: '100%', borderRadius: radius.pill }}
          />
        )}
      </View>

      {/* Raised thumb, centred on the value. Omitted in track-only mode. */}
      {hideThumb ? null : (
        <View
          style={{
            position: 'absolute',
            left: centreX - thumbSize / 2,
            width: thumbSize,
            height: thumbSize,
            borderRadius: radius.pill,
            backgroundColor: theme.background,
            borderWidth: 1.5,
            borderColor: color ?? theme.accent,
            boxShadow: shadows.raisedSm,
          }}
        />
      )}
    </View>
  );

  // Track-only mode is non-interactive — render the body without a gesture.
  if (hideThumb) {
    return body;
  }

  return <GestureDetector gesture={gesture}>{body}</GestureDetector>;
}
