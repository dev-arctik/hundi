// src/state/useFirstHomePermissionPrompt.ts
// Shows the OS notification-permission prompt the first time the user lands on Home (F-84), whether straight after onboarding or on an existing install that was never asked.
// It asks at most once ever: app_settings.notification_prompt_asked records the prompt (Home's or Settings'), because Android 13+ reports a never-asked permission as 'denied'.
// An install that denied from Settings before this flag existed gets this one Home prompt too; accepted, since Android itself stops showing it after a second refusal.
// A grant is published through refreshNotificationPermission(), so NotificationSync schedules the reminders through its serialized reconcile.

import { useEffect } from 'react';
import { useIsFocused } from 'expo-router';

import { getSettings } from '@/db';
import { canPromptForNotifications } from '@/notifications/scheduler';
import { askForNotificationPermission } from '@/state/useNotificationPermission';

// How long Home must sit focused and free of popups before the prompt shows, so it never lands on the onboarding → Home transition or a tap that is opening a confirm.
const SETTLE_MS = 1200;

// Once per process: a Home remount (or a second Home) never runs the check twice.
let attempted = false;

async function promptIfNeverAsked(): Promise<void> {
  if (attempted) return;
  attempted = true;
  if (getSettings()?.notificationPromptAsked !== false) return;
  if (!(await canPromptForNotifications())) return;
  await askForNotificationPermission();
}

// `blocked` is true while Home shows a popup of its own (a ConfirmModal); the countdown restarts once it closes.
export function useFirstHomePermissionPrompt(blocked: boolean): void {
  const focused = useIsFocused();
  useEffect(() => {
    if (attempted || blocked || !focused) return;
    const timer = setTimeout(() => void promptIfNeverAsked(), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [blocked, focused]);
}
