// src/state/useForegroundDay.ts
// Today's local day key ("2026-12-09"), refreshed each time the app comes back to the foreground.
// NotificationSync puts it in its signature, so the reminder reconcile also runs on the first foreground of each new day, not only on a cold start.
// That keeps the scheduler's 12-month window of dated reminders rolling forward for someone who never kills the app (F-35).

import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { toLocalDayKey } from '@/core/date';

export function useForegroundDay(): string {
  const [day, setDay] = useState(() => toLocalDayKey(new Date()));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      // Same day → same string, so React skips the update and nothing re-runs.
      if (state === 'active') setDay(toLocalDayKey(new Date()));
    });
    return () => sub.remove();
  }, []);
  return day;
}
