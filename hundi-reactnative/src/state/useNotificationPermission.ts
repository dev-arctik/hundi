// src/state/useNotificationPermission.ts
// Whether Hundi may post notifications right now: read on mount and again each time the app comes back to the foreground.
// The user can revoke or re-grant it in the phone's settings while Hundi is in the background, and nothing else in the app would notice (F-79).
// NotificationSync keys its reconcile on it, and Settings → Notifications uses it to show the switches as they really behave.

import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { setNotificationPromptAsked } from '@/db';
import { hasNotificationPermission, requestNotificationPermission } from '@/notifications/scheduler';

// One shared value, so a grant seen by one screen reaches every reader at once; null until the first read lands.
let granted: boolean | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Re-read the OS permission and publish it to every mounted reader; returns the fresh value.
// Call it right after asking for permission, so the answer lands without waiting for the next foreground.
export async function refreshNotificationPermission(): Promise<boolean> {
  const next = await hasNotificationPermission();
  if (next !== granted) {
    granted = next;
    listeners.forEach((listener) => listener());
  }
  return next;
}

// Show the OS prompt and publish the answer; returns granted.
// Home's first-landing prompt and Settings → Notifications both ask through here, so the asked flag is recorded before every prompt and a crash mid-dialog can't lead to a second one (F-84).
export async function askForNotificationPermission(): Promise<boolean> {
  setNotificationPromptAsked();
  await requestNotificationPermission();
  return refreshNotificationPermission();
}

export function useNotificationPermission(): boolean | null {
  const value = useSyncExternalStore(subscribe, () => granted);
  useEffect(() => {
    void refreshNotificationPermission();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshNotificationPermission();
    });
    return () => sub.remove();
  }, []);
  return value;
}
