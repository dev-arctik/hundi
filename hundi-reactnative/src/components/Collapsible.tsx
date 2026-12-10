// src/components/Collapsible.tsx
// Smooth height + fade collapse for conditionally-relevant content (e.g. a
// settings field that only matters while its toggle is on). Animates the
// MEASURED content height between 0 and full — animating a real `height` (not a
// layout preset) makes the rows below reflow every frame, so nothing snaps.
// Driven by the @/theme motion tokens; honours the OS reduced-motion setting.

import { ReactNode, useEffect } from 'react';
import { LayoutChangeEvent, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { duration, easingReanimated } from '@/theme';

type CollapsibleProps = {
  /** Expanded when true; collapses to zero height + fades out when false. */
  expanded: boolean;
  children: ReactNode;
};

export function Collapsible({ expanded, children }: CollapsibleProps) {
  const reduceMotion = useReducedMotion();
  // 0 = collapsed, 1 = fully expanded. Drives both height and opacity.
  const progress = useSharedValue(expanded ? 1 : 0);
  // Natural content height, captured from the inner wrapper's onLayout.
  const contentHeight = useSharedValue(0);
  const measured = useSharedValue(false);

  useEffect(() => {
    const target = expanded ? 1 : 0;
    progress.value = reduceMotion
      ? target
      : withTiming(target, {
          // Expand a touch slower than collapse — entrances read as deliberate,
          // dismissals as quick.
          duration: expanded ? duration.standard : duration.fast,
          easing: easingReanimated.inOut,
        });
  }, [expanded, reduceMotion, progress]);

  const animatedStyle = useAnimatedStyle(() => {
    // Until the content is measured we can't interpolate a height. The inner
    // wrapper is absolutely positioned (zero in-flow height), so default to the
    // measured natural height once known, else stay closed/open by progress.
    if (!measured.value) {
      return { height: undefined, opacity: progress.value };
    }
    return { height: progress.value * contentHeight.value, opacity: progress.value };
  });

  const onLayout = (e: LayoutChangeEvent) => {
    contentHeight.value = e.nativeEvent.layout.height;
    measured.value = true;
  };

  return (
    <Animated.View style={[animatedStyle, { overflow: 'hidden' }]} pointerEvents={expanded ? 'auto' : 'none'}>
      {/* Absolutely positioned so its layout is NEVER constrained by the outer
          view's animated (clipped) height — onLayout always reports the true
          natural height. The outer height is driven solely by the animation. */}
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0 }} onLayout={onLayout}>
        {children}
      </View>
    </Animated.View>
  );
}
