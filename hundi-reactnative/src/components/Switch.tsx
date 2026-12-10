// src/components/Switch.tsx
// Neumorphic toggle switch — the RN counterpart of design/hundi_design.pen §29
// (switch-off T350iE / switch-on Pde3w / disabled VBLji · j8Izh). One component,
// every .pen variant via props: a 60×32 inset pill track holding a raised 24px
// thumb that slides right and fills with the accent gradient when on. The thumb
// travel animates with the spring curve (tactile toggle flip, per §07 Motion).

import { useEffect } from 'react';
import { Animated, Pressable, useAnimatedValue, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { duration, easing, radius, useShadows, useTheme } from '@/theme';

// Track / thumb metrics from the .pen: 60×32 track, 24px thumb, 4px margin.
const TRACK_WIDTH = 60;
const TRACK_HEIGHT = 32;
const THUMB_SIZE = 24;
const THUMB_MARGIN = 4;
const TRAVEL = TRACK_WIDTH - THUMB_SIZE - THUMB_MARGIN * 2; // off → on distance

type SwitchProps = {
  /** Controlled on/off state. */
  value: boolean;
  /** Fired with the flipped state on press. */
  onValueChange?: (next: boolean) => void;
  disabled?: boolean;
};

export function Switch({ value, onValueChange, disabled = false }: SwitchProps) {
  const theme = useTheme();
  const shadows = useShadows();

  // 0 → off (left), 1 → on (right). Drives both the thumb travel and the
  // gradient crossfade — translate/opacity only, so the native driver applies.
  const progress = useAnimatedValue(value ? 1 : 0);

  useEffect(() => {
    Animated.timing(progress, {
      toValue: value ? 1 : 0,
      duration: duration.standard,
      easing: easing.spring, // overshooting flip, per the motion tokens
      useNativeDriver: true,
    }).start();
  }, [value, progress]);

  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [0, TRAVEL] });

  return (
    <Pressable
      onPress={() => onValueChange?.(!value)}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
    >
      {/* Track — inset well carved into the page (the .pen $inset-fill pill). */}
      <View
        style={{
          width: TRACK_WIDTH,
          height: TRACK_HEIGHT,
          borderRadius: radius.pill,
          backgroundColor: theme.background,
          boxShadow: shadows.insetSm,
          justifyContent: 'center',
          opacity: disabled ? 0.5 : 1,
        }}
      >
        <Animated.View
          style={{
            width: THUMB_SIZE,
            height: THUMB_SIZE,
            marginLeft: THUMB_MARGIN,
            borderRadius: radius.pill,
            boxShadow: shadows.raisedSm,
            // Off-state thumb is a visible gray puck — theme.background melted
            // into the track in dark mode (only shadows separated them). The
            // on-state gradient fades in OVER this, so the flip crossfades
            // gray → accent.
            backgroundColor: theme.textMuted,
            overflow: 'hidden',
            transform: [{ translateX }],
          }}
        >
          {/* On-state accent gradient — fades in over the plain thumb. */}
          <Animated.View style={{ flex: 1, opacity: progress }}>
            <LinearGradient
              colors={[theme.accent, theme.accentSoft]}
              start={{ x: 1, y: 1 }}
              end={{ x: 0, y: 0 }} // .pen rotation 315° — accent from bottom-right
              style={{ flex: 1 }}
            />
          </Animated.View>
        </Animated.View>
      </View>
    </Pressable>
  );
}
