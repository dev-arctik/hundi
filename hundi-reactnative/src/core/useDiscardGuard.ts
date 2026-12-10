// src/core/useDiscardGuard.ts
// Unsaved-changes navigation guard shared by the income/edit-split form routes.
// Intercepts EVERY way off the screen — appbar back arrow, Android hardware
// back, gestures — via the navigation 'beforeRemove' event: while `dirty`, the
// removal is prevented and the blocked action is parked so the route can show
// the <DiscardDialog>; "Discard" replays the parked action, "Keep editing"
// drops it. allowLeave() opens a synchronous (ref-based) bypass so a successful
// save can router.back() in the same tick without tripping the guard.

import { useEffect, useRef, useState } from 'react';
import { useNavigation } from 'expo-router';

// The parked navigation action — replayed via navigation.dispatch on Discard.
// Typed structurally (expo-router doesn't export NavigationAction).
type ParkedAction = { type: string };

export function useDiscardGuard(dirty: boolean): {
  /** Non-null while the discard warning should be visible. */
  pendingAction: ParkedAction | null;
  /** "Keep editing" — close the warning, stay put. */
  keep: () => void;
  /** "Discard" — replay the parked navigation and leave. */
  discard: () => void;
  /** Disarm the guard (synchronously) before a programmatic post-save back. */
  allowLeave: () => void;
} {
  const navigation = useNavigation();
  const [pendingAction, setPendingAction] = useState<ParkedAction | null>(null);

  // A ref, not state, so allowLeave() disarms the guard in the same tick as the router.back() that follows it.
  const allowRef = useRef(false);

  // `dirty` is a boolean, so the listener re-subscribes only when the form flips clean ↔ dirty, not per keystroke.
  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      // Clean form, or a deliberate post-save/discard leave → let it through.
      if (!dirty || allowRef.current) return;
      e.preventDefault();
      setPendingAction(e.data.action);
    });
    return unsubscribe;
  }, [navigation, dirty]);

  return {
    pendingAction,
    keep: () => setPendingAction(null),
    discard: () => {
      if (!pendingAction) return;
      allowRef.current = true; // don't re-intercept the replayed action
      setPendingAction(null);
      navigation.dispatch(pendingAction);
    },
    allowLeave: () => {
      allowRef.current = true;
    },
  };
}
