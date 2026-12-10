// src/notifications/quietHours.ts
// Pure quiet-hours math — no expo / RN / DB imports, so it's unit-testable in
// isolation. Owns the "is this time inside the silence window?" decision and the
// shift that moves an in-window reminder to the window's end. Consumed by the
// notification scheduler; the window is two 'HH:MM' 24h strings (or null = off).

export type QuietWindow = { start: number; end: number }; // minutes-of-day [0,1440)

// Parse the persisted 'HH:MM' pair into minutes-of-day, or null when either is
// missing (quiet hours off).
export function parseQuietWindow(start: string | null, end: string | null): QuietWindow | null {
  if (!start || !end) return null;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if ([sh, sm, eh, em].some((n) => !Number.isFinite(n))) return null;
  return { start: sh * 60 + sm, end: eh * 60 + em };
}

// True for a window whose start equals its end: it covers no time, so it silences nothing.
// Settings refuses to save one and flags any that was saved before that check existed (F-34).
export function isEmptyQuietWindow(start: string | null, end: string | null): boolean {
  const w = parseQuietWindow(start, end);
  return w != null && w.start === w.end;
}

// Is a minute-of-day inside the window? The window END is EXCLUSIVE (the end time
// is the first moment alerts are allowed again). Handles windows that wrap past
// midnight, e.g. 22:00–07:00 where start (1320) > end (420).
export function inQuietWindow(minuteOfDay: number, w: QuietWindow): boolean {
  if (w.start === w.end) return false; // empty window — silences nothing
  return w.start < w.end
    ? minuteOfDay >= w.start && minuteOfDay < w.end
    : minuteOfDay >= w.start || minuteOfDay < w.end;
}

// If a reminder's fire time falls inside the quiet window, push it to the
// window's END (first allowed moment); otherwise return it unchanged. A null/off
// window is a no-op.
export function shiftOutOfQuietHours(
  hour: number,
  minute: number,
  start: string | null,
  end: string | null,
): { hour: number; minute: number } {
  const w = parseQuietWindow(start, end);
  if (!w) return { hour, minute };
  if (!inQuietWindow(hour * 60 + minute, w)) return { hour, minute };
  return { hour: Math.floor(w.end / 60), minute: w.end % 60 };
}

// For an alert that would go out RIGHT NOW (the event-driven budget-low alert): the moment the quiet window ends when `now` is inside it, else null (send now).
// This is the immediate-alert twin of shiftOutOfQuietHours, so a muted alert lands at the same window end the scheduled reminders move to.
export function quietWindowEndAfter(now: Date, start: string | null, end: string | null): Date | null {
  const w = parseQuietWindow(start, end);
  if (!w || !inQuietWindow(now.getHours() * 60 + now.getMinutes(), w)) return null;
  const endToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.floor(w.end / 60), w.end % 60);
  // A window that wraps midnight (22:00–07:00) seen at 23:00 ends tomorrow, not earlier today.
  return endToday.getTime() > now.getTime() ? endToday : new Date(endToday.getFullYear(), endToday.getMonth(), endToday.getDate() + 1, endToday.getHours(), endToday.getMinutes());
}
