// src/notifications/deepLink.ts
// Pure tap-to-open rules for delivered reminders (F-30): which `data.route` values a notification may deep-link to, and the key that stops one tap being handled twice.
// No expo/RN imports, so it's testable in isolation; the NotificationResponseSync bridge in _layout wires it to expo-notifications + expo-router.
// A notification's payload is untrusted input (it outlives app updates and can be stale), so anything outside the known route set is ignored, never navigated to.

// Every route a scheduled reminder or alert can carry (scheduler.ts `data.route`).
export type ReminderRoute = '/income' | '/spend' | '/spend/redistribute' | '/invest' | '/save' | `/piggy/${number}`;

// The bottom-tab destinations; the rest open as stack screens over the tabs.
const TAB_ROUTES: ReadonlySet<string> = new Set(['/income', '/spend', '/invest', '/save']);
const STATIC_ROUTES: ReadonlySet<string> = new Set([...TAB_ROUTES, '/spend/redistribute']);
// Piggy detail takes a positive integer id only.
const PIGGY_ROUTE = /^\/piggy\/[1-9]\d*$/;

// The route a notification's `data` payload asks for, or null when it has none or names anything outside the known set.
export function reminderRouteFrom(data: unknown): ReminderRoute | null {
  if (data == null || typeof data !== 'object') return null;
  const route = (data as { route?: unknown }).route;
  if (typeof route !== 'string') return null;
  if (STATIC_ROUTES.has(route) || PIGGY_ROUTE.test(route)) return route as ReminderRoute;
  return null;
}

// True for a bottom-tab route. On a cold start a tab must be the FIRST landing route, not a push after /home: the tab pager reports its initial page once it mounts, which would snap a just-pushed tab back to Home.
export function isTabRoute(route: ReminderRoute): boolean {
  return TAB_ROUTES.has(route);
}

// One key per DELIVERY, not per request: a MONTHLY trigger re-delivers under the same request id every month, so the delivery date is part of the key.
// The cold-start read and the response listener can both report the same tap; this key lets the bridge handle it once.
export function responseKey(requestId: string, deliveredAt: number): string {
  return `${requestId}@${deliveredAt}`;
}
