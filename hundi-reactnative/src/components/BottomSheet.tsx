// src/components/BottomSheet.tsx
// Reusable modal bottom sheet — a content-height panel that rises from the bottom
// edge over a scrim. Functionally a modal dialog, but bottom-anchored with a
// slide-up animation (vs a dialog's center scale/fade). Holds arbitrary children
// (pickers, confirmations). Mirrors design/hundi_design.pen sheet cAg74: top-
// rounded raised surface, centered drag handle, padding $s5 / gap $s4, capped
// width centered on wide screens. Dismiss via scrim tap, swipe-down past a
// threshold/velocity, or Android hardware back. The panel stays clear of the
// keyboard and never outgrows the window; content with flexShrink gives up the
// room, so a sheet with a text field should have one shrinkable child.
//
// The scrim + Modal + safe-area + hardware-back infrastructure now lives in the
// shared <Overlay>; BottomSheet wraps its slide-up panel in it. The Dialog family
// reuses the same <Overlay> with a center scale/fade entrance instead of a slide.

import {
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEffect } from 'react';

import { duration, easingReanimated, radius, spacing, typography, useTheme } from '@/theme';

import { Overlay } from './Overlay';

// Widest the panel grows before it stops stretching and centers — matches how
// BottomNav caps its content on tablets/wide screens.
const MAX_WIDTH = 420;

// Drag must exceed this distance OR fling faster than this velocity to dismiss;
// otherwise the sheet springs back to rest. Below-threshold drags still track
// the finger for a tactile feel.
const DISMISS_DISTANCE = 120;
const DISMISS_VELOCITY = 800;

// Off-screen travel for the slide animation. A large constant guarantees the
// panel is fully clear of the bottom edge regardless of its measured height.
const HIDDEN_OFFSET = 900;

// Entrance/exit easing — the shared "out" curve (Reanimated-compatible) used
// for modals & sheets. Lives in the motion token, not inlined here.
const SHEET_EASING = easingReanimated.out;

type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** Optional header title (TypeStyle / H3 — matches the .pen sheet header). */
  title?: string;
  /** Optional muted line under the title (TypeStyle / Caption, textSecondary). */
  subtitle?: string;
  /** Show the top-center drag handle. Default true. */
  showHandle?: boolean;
  /** Scroll the body content (for long pickers like the icon grid). Default false. */
  scrollable?: boolean;
  children: React.ReactNode;
};

export function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  showHandle = true,
  scrollable = false,
  children,
}: BottomSheetProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();

  // translateY: 0 = rested (visible), HIDDEN_OFFSET = fully off-screen.
  const translateY = useSharedValue(HIDDEN_OFFSET);

  // Animate the panel in/out whenever `visible` flips. Reduce-motion users get
  // an instant snap (no slide). The scrim fade is owned by <Overlay>.
  // translateY is read/written via get()/set() throughout, Reanimated's React-Compiler-safe accessors (a plain `.value` write in the gesture worklets trips the react-hooks immutability rule).
  useEffect(() => {
    if (visible) {
      translateY.set(reduceMotion ? 0 : withSpring(0, { damping: 22, stiffness: 220, mass: 0.9 }));
    } else {
      translateY.set(
        reduceMotion
          ? HIDDEN_OFFSET
          : withTiming(HIDDEN_OFFSET, { duration: duration.standard, easing: SHEET_EASING }),
      );
    }
  }, [visible, reduceMotion, translateY]);

  // Swipe-down-to-dismiss: track the finger downward only; release decides
  // between dismiss (past distance OR velocity) and spring-back to rest.
  // Direction-gated so horizontal scrollables inside the sheet (e.g. the icon
  // picker grid) keep their swipes: 10px of horizontal travel FAILS the pan,
  // and only downward travel activates it (the sheet never drags upward).
  // A vertical list inside a sheet must be gesture-handler's own FlatList/ScrollView: it claims the drag before this pan's 10px, where React Native's would let the sheet move instead of the list.
  const pan = Gesture.Pan()
    .activeOffsetY(10)
    .failOffsetX([-10, 10])
    .onChange((e) => {
      const next = translateY.get() + e.changeY;
      translateY.set(next < 0 ? 0 : next); // clamp — can't drag above rest
    })
    .onEnd((e) => {
      if (translateY.get() > DISMISS_DISTANCE || e.velocityY > DISMISS_VELOCITY) {
        translateY.set(
          withTiming(
            HIDDEN_OFFSET,
            { duration: duration.standard, easing: SHEET_EASING },
            () => runOnJS(onClose)(), // flips `visible` → Overlay fades the scrim out
          ),
        );
      } else {
        translateY.set(withSpring(0, { damping: 22, stiffness: 220 }));
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.get() }] }));

  // Panel never wider than MAX_WIDTH; centered on wide screens.
  const panelWidth = Math.min(width, MAX_WIDTH);

  return (
    <Overlay visible={visible} onClose={onClose} justify="flex-end">
      <Animated.View style={[{ width: panelWidth }, sheetStyle]}>
        {/* collapsable={false}: stop Android from view-flattening the gesture's
            child View — flattening detaches the pan handler (RNGH warns about it,
            and it surfaces e.g. when the sheet re-renders with the keyboard up and
            you tap elsewhere). The wrapper stretches to the panel width unchanged. */}
        <GestureDetector gesture={pan}>
          <View collapsable={false}>
            <SheetPanel
              title={title}
              subtitle={subtitle}
              showHandle={showHandle}
              scrollable={scrollable}
              background={theme.background}
              textColor={theme.textPrimary}
              handleColor={theme.textSecondary}
            >
              {children}
            </SheetPanel>
          </View>
        </GestureDetector>
      </Animated.View>
    </Overlay>
  );
}

// The visible panel surface. Split out so useSafeAreaInsets() runs INSIDE the
// re-provided SafeAreaProvider above (a hook can't read a provider mounted in
// the same component). Mirrors the .pen cAg74 surface exactly.
function SheetPanel({
  title,
  subtitle,
  showHandle,
  scrollable,
  background,
  textColor,
  handleColor,
  children,
}: {
  title?: string;
  subtitle?: string;
  showHandle: boolean;
  scrollable: boolean;
  background: string;
  textColor: string;
  handleColor: string;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const keyboard = useReanimatedKeyboardAnimation();

  // Bottom padding grows with the keyboard (its height is negative while open), so the panel keeps filling the space behind it.
  // The keyboard covers the navigation bar, hence the larger of the two rather than their sum.
  const bottomInset = insets.bottom;
  const keyboardPadding = useAnimatedStyle(() => ({
    paddingBottom: spacing.s5 + Math.max(bottomInset, -keyboard.height.get()),
  }));

  return (
    <Animated.View
      style={[{
        backgroundColor: background,
        // Top-rounded only — the panel is flush with the bottom edge.
        borderTopLeftRadius: radius.lg,
        borderTopRightRadius: radius.lg,
        // No panel shadow — scrim provides the separation (matches the modals).
        paddingTop: spacing.s5,
        paddingHorizontal: spacing.s5,
        // Leaves a strip of scrim above even the tallest sheet, so it still reads as one and can be tapped away.
        maxHeight: windowHeight - insets.top - spacing.s4,
        gap: spacing.s4,
      }, keyboardPadding]}
    >
      {/* Drag handle — the only neumorphic-ish accent on the panel itself
          (40×4 pill, textSecondary @ ~20%); per the convention the panel is a
          plain elevated surface and tactile treatment lives on its controls. */}
      {showHandle ? (
        <View style={{ alignItems: 'center', width: '100%' }}>
          <View
            style={{
              width: 40,
              height: 4,
              borderRadius: radius.pill,
              backgroundColor: handleColor + '33', // ~20% — matches .pen #A0A4B833
            }}
          />
        </View>
      ) : null}

      {/* Header — title, with an optional muted subtitle under it (.pen eAcpA). */}
      {title || subtitle ? (
        <View style={{ gap: 2 }}>
          {title ? <Text style={[typography.h3, { color: textColor }]}>{title}</Text> : null}
          {subtitle ? (
            <Text style={[typography.caption, { color: theme.textSecondary }]}>{subtitle}</Text>
          ) : null}
        </View>
      ) : null}

      {scrollable ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: spacing.s4 }}
          // Bound long sheets so they never exceed ~70% of the screen.
          style={{ maxHeight: 460 }}
        >
          {children}
        </ScrollView>
      ) : (
        children
      )}
    </Animated.View>
  );
}
