// src/components/ProgressBar.tsx
// Determinate progress — mirrors design/hundi_design.pen §15 (node MCmkZ). Two
// shapes, one shared color contract:
//   <ProgressBar>  → linear gradient fill over a recessed inset groove (linear subsection)
//   <ProgressRing> → circular gradient arc in a neumorphic well (ring subsection)
// Color carries the meaning, not the percentage: 100% is a celebration (goal) or
// an alarm (over budget) depending on the variant. Four color states via `variant`:
//   normal → accent · warn → amber · over → red · goal → emerald
// The ring uses react-native-svg for the arc; the bar uses expo-linear-gradient.

import { useId } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';

import {
  brandGradients,
  overlayHexOnColor,
  radius,
  spacing,
  typography,
  useShadows,
  useTheme,
} from '@/theme';

import { Surface, useSurfaceColor } from './Surface';

export type ProgressVariant = 'normal' | 'warn' | 'over' | 'goal';

// Each variant's [start, end] gradient — role-locked brand colors. Shared by the
// bar and the ring so a color change updates both shapes at once.
export const PROGRESS_GRADIENTS: Record<ProgressVariant, readonly [string, string]> = {
  normal: ['#8B8FFF', '#A5A9FF'], // accent — matches the .pen normal indicator
  warn: brandGradients.amber,
  over: brandGradients.red,
  goal: brandGradients.emerald,
};

// Clamp completion to a drawable 0–1 (over-budget still maxes the indicator).
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const TRACK_HEIGHT = 10;

// ── Linear bar ───────────────────────────────────────────────────────────────
type ProgressBarProps = {
  /** Completion 0–1. Above 1 clamps the fill to full. */
  value: number;
  variant?: ProgressVariant;
};

export function ProgressBar({ value, variant = 'normal' }: ProgressBarProps) {
  const shadows = useShadows();
  useTheme(); // subscribe so the bar re-renders on theme flip (groove fill is theme-derived)
  // Carve into whatever surface the bar sits on (page bg by default, a card's
  // surface inside a Surface) — same rule as a Surface inset well.
  const surround = useSurfaceColor();

  const pct = clamp01(value) * 100;
  const colors = PROGRESS_GRADIENTS[variant];

  // The unfilled track is a true neumorphic GROOVE, not a flat dark pill: an inner
  // shadow (insetXs — tuned for small elements, reads at 10px) plus a tonal recess
  // (insetSurfaceTint sunk into the surround). The tonal step is what carries the
  // recess in dark mode, where the inner shadow is near-invisible on the near-black
  // page; it's transparent in light mode, where the inner shadow alone reads.
  const grooveFill = overlayHexOnColor(shadows.insetSurfaceTint, surround);

  // Layered so the inset stays OUT of the filled region: the recessed groove is a
  // full-width BASE layer; the gradient fill is an overlay sibling painted ON TOP
  // at `pct` width. Where the fill exists it fully covers the groove (crisp
  // gradient, no inset darkening bleeds through); where it doesn't, the groove
  // shows — so the inner shadow reads only in the unfilled portion. The pill
  // container clips both to the rounded shape.
  return (
    <View style={{ height: TRACK_HEIGHT, width: '100%', borderRadius: radius.pill, overflow: 'hidden' }}>
      {/* Recessed groove — base layer, spans the full track. */}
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
      {/* Gradient fill — overlay sibling, covers the groove up to `pct`. */}
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{ height: TRACK_HEIGHT, width: `${pct}%`, borderRadius: radius.pill }}
      />
    </View>
  );
}

// ── Circular ring ────────────────────────────────────────────────────────────
// Ratio of arc stroke to diameter, from the .pen: track Ø = 0.84×outer, ring
// thickness ≈ 8px on a 100px ring → 0.08. Hero (240px) keeps the same ratios.
const ARC_STROKE_RATIO = 0.08;
const ARC_DIAMETER_RATIO = 0.84; // arc ring sits inset from the raised outer edge

type ProgressRingProps = {
  /** Completion 0–1. Above 1 clamps the arc to a full sweep. */
  value: number;
  variant?: ProgressVariant;
  /** Outer diameter in px. Defaults to 100 (the .pen state-ring size; hero is 240). */
  size?: number;
  /** Center content. Defaults to a "NN%" label sized to the ring. */
  children?: React.ReactNode;
};

export function ProgressRing({ value, variant = 'normal', size = 100, children }: ProgressRingProps) {
  const theme = useTheme();
  const shadows = useShadows();

  const pct = clamp01(value);
  const [from, to] = PROGRESS_GRADIENTS[variant];
  // Unique gradient id per ring so multiple rings on screen don't share a def; useId keeps it stable across re-renders.
  const gradientId = `progress-arc-${useId()}`;

  // Arc geometry: the SVG circle is stroked, so its radius is the centerline of
  // the ring (outer edge − half the stroke). strokeDasharray reveals `pct` of
  // the circumference; the −90° rotation moves the start point to 12 o'clock.
  const arcOuter = size * ARC_DIAMETER_RATIO;
  const strokeWidth = size * ARC_STROKE_RATIO;
  const r = (arcOuter - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const center = size / 2;

  // Inner inset disc — sits inside the arc ring (insetFill, like the .pen).
  const innerSize = arcOuter - strokeWidth * 2;
  // Label scales with the ring (16px on a 100px ring, ~40px on the 240px hero).
  const labelStyle = size >= 180 ? typography.number : { ...typography.number, fontSize: 16, letterSpacing: -0.2 };

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Raised neumorphic outer disc (same diameter as the arc ring). */}
      <View
        style={{
          position: 'absolute',
          width: arcOuter,
          height: arcOuter,
          borderRadius: arcOuter / 2,
          backgroundColor: theme.background,
          boxShadow: size >= 180 ? shadows.raisedLg : shadows.raised,
        }}
      />

      {/* Track + gradient arc. */}
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Defs>
          <SvgLinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            {/* .pen arc gradient runs top→bottom with the lighter stop on top,
                so the ring puts `to` (lighter) at the top, `from` at the bottom. */}
            <Stop offset="0" stopColor={to} />
            <Stop offset="1" stopColor={from} />
          </SvgLinearGradient>
        </Defs>
        {/* Track ring — recessed groove behind the arc. */}
        <Circle cx={center} cy={center} r={r} stroke={shadows.insetFill} strokeWidth={strokeWidth} fill="none" />
        {/* Gradient arc — starts at top (12 o'clock), sweeps clockwise. */}
        <Circle
          cx={center}
          cy={center}
          r={r}
          stroke={`url(#${gradientId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - pct)}
          transform={`rotate(-90 ${center} ${center})`}
        />
      </Svg>

      {/* Inner inset disc with the center label — a real neumorphic well carved INTO
          the raised outer disc: same theme.background fill (so it's the same material
          as the outer disc, line 150), depth from the inner shadow only. Sized 68px+
          here, well past the ≤20px insetFill-fallback threshold, so it uses a true
          Surface inset rather than the flat tint it had before. */}
      <Surface
        elevation="insetSm"
        radius={innerSize / 2}
        color={theme.background}
        style={{
          width: innerSize,
          height: innerSize,
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.s1,
        }}
      >
        {children ?? (
          <Text style={[labelStyle, { color: theme.textPrimary }]}>{Math.round(value * 100)}%</Text>
        )}
      </Surface>
    </View>
  );
}
