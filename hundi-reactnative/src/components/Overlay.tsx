// src/components/Overlay.tsx
// Reusable modal overlay shell — the scrim + Modal + safe-area + hardware-back
// infrastructure shared by every full-screen overlay (bottom sheets, dialogs).
// It owns ONLY the backdrop: a transparent RN Modal, a theme.scrim Pressable
// that dismisses on tap, a re-mounted SafeAreaProvider (RN Modal renders outside
// the app's provider tree), Android hardware-back dismissal, and a Reanimated
// scrim fade. The child positions itself and owns its own entrance animation —
// a bottom sheet slides up; a dialog scales+fades in the center.

import { useEffect } from 'react';
import { BackHandler, Modal, Pressable, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { duration, useTheme } from '@/theme';

type OverlayProps = {
  visible: boolean;
  onClose: () => void;
  /** How the child is anchored within the full-screen container. Sheets sit at
      the bottom-center; dialogs sit dead-center. */
  justify?: 'center' | 'flex-end';
  children: React.ReactNode;
};

export function Overlay({ visible, onClose, justify = 'center', children }: OverlayProps) {
  const theme = useTheme();

  // Scrim opacity is the only thing Overlay animates; it fades in/out with the
  // overlay so the backdrop tracks the content. Consumers animate their content.
  const scrimOpacity = useSharedValue(0);

  useEffect(() => {
    scrimOpacity.value = withTiming(visible ? 1 : 0, { duration: duration.standard });
  }, [visible, scrimOpacity]);

  // Android hardware back closes the overlay while it's open.
  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true; // consume — don't navigate away
    });
    return () => sub.remove();
  }, [visible, onClose]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: scrimOpacity.value }));

  return (
    // animationType "none" — Reanimated owns entrance/exit; transparent so the
    // scrim shows the page behind it.
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {/* RN Modal renders in a SEPARATE native hierarchy, outside the app's root
          GestureHandlerRootView — so gestures inside it (the bottom sheet's swipe-
          to-dismiss pan) get no touches unless we re-root gesture-handler here.
          Also re-provide SafeAreaProvider so useSafeAreaInsets() resolves. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <View style={{ flex: 1, justifyContent: justify, alignItems: 'center' }}>
            {/* Scrim: full-screen tap target that dismisses; fades with the overlay. */}
            <Pressable style={{ position: 'absolute', inset: 0 }} onPress={onClose}>
              <Animated.View style={[{ flex: 1, backgroundColor: theme.scrim }, scrimStyle]} />
            </Pressable>

            {children}
          </View>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </Modal>
  );
}
