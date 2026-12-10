// src/components/SplitBar.tsx
// Combined income-split bar — mirrors design/hundi_design.pen §37 sKrF9
// (split-combined-bar). An inset pill holding 3 hue-gradient segments in the
// fixed E → I → S order (expenses=red, investments=indigo, savings=amber). The
// segment order is design-intent and must NOT be reordered; unlike the .pen
// (which hardcodes widths because Pencil has no flex-grow), RN drives each
// segment's width from its actual percentage via flex weight.
//
// Each segment's width is held in a Reanimated shared value. With `animate`
// (preset jumps), widths GLIDE via withTiming; without it (slider drag, and the
// read-only SplitLegend) they snap 1:1 so dragging tracks the thumb instantly.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { brandGradients, duration, easingReanimated, radius, useShadows } from '@/theme';

const AnimatedLinearGradient = Animated.createAnimatedComponent(LinearGradient);

// Inter-segment spacing. Animated alongside flexGrow so a segment collapsing to
// 0% takes its leading gap with it (no stray gap left in the pill).
const SEGMENT_GAP = 2;

type SplitBarProps = {
  /** Percentages — should sum to 100. Rendered E → I → S regardless of values. */
  expenses: number;
  investments: number;
  savings: number;
  /** Bar thickness. Default 14 (the §37 look). */
  height?: number;
  /**
   * When true, width changes GLIDE (preset jumps). When false (default), widths
   * snap 1:1 — used by slider drag (gliding feels laggy) and the read-only
   * SplitLegend.
   */
  animate?: boolean;
};

// One gradient segment whose flexGrow (and leading gap) is driven by a shared
// value. Kept always-mounted so shrinking to 0% glides instead of popping out.
function Segment({
  weight,
  precedingWeight,
  colors,
  isFirst,
  animate,
}: {
  weight: number;
  /** Sum of weights of all segments before this one — gates the leading gap. */
  precedingWeight: number;
  colors: readonly [string, string];
  isFirst: boolean;
  animate: boolean;
}) {
  const grow = useSharedValue(weight);
  const preceding = useSharedValue(precedingWeight);

  useEffect(() => {
    if (animate) {
      grow.value = withTiming(weight, { duration: duration.slow, easing: easingReanimated.out });
      preceding.value = withTiming(precedingWeight, {
        duration: duration.slow,
        easing: easingReanimated.out,
      });
    } else {
      grow.value = weight;
      preceding.value = precedingWeight;
    }
  }, [weight, precedingWeight, animate, grow, preceding]);

  const animatedStyle = useAnimatedStyle(() => ({
    flexGrow: grow.value,
    // Leading gap only exists between two VISIBLE segments. It collapses when
    // this segment shrinks to 0% OR when everything before it is 0% (so a 0%
    // expenses leaves no stray gap before investments). Ramps over the first
    // 1% of the gating weight.
    marginLeft: isFirst
      ? 0
      : Math.min(grow.value, preceding.value, 1) * SEGMENT_GAP,
  }));

  return (
    <AnimatedLinearGradient
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={[{ flexBasis: 0, borderRadius: radius.pill }, animatedStyle]}
    />
  );
}

export function SplitBar({
  expenses,
  investments,
  savings,
  height = 14,
  animate = false,
}: SplitBarProps) {
  const shadows = useShadows();

  // E → I → S order is design-intent — keep this sequence.
  const segments: { key: string; weight: number; colors: readonly [string, string] }[] = [
    { key: 'expenses', weight: expenses, colors: brandGradients.red },
    { key: 'investments', weight: investments, colors: brandGradients.indigo },
    { key: 'savings', weight: savings, colors: brandGradients.amber },
  ];

  return (
    <View
      style={{
        flexDirection: 'row',
        height,
        borderRadius: radius.pill,
        backgroundColor: shadows.insetFill,
        overflow: 'hidden',
        alignSelf: 'stretch',
      }}
    >
      {segments.map((s, i) => (
        <Segment
          key={s.key}
          weight={s.weight}
          precedingWeight={segments.slice(0, i).reduce((sum, p) => sum + p.weight, 0)}
          colors={s.colors}
          isFirst={i === 0}
          animate={animate}
        />
      ))}
    </View>
  );
}
