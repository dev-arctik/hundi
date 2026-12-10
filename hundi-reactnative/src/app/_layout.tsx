// src/app/_layout.tsx
// Root layout. The app bootstrap: loads fonts AND initializes the local data
// store (run migrations + seed singletons) as the first async work — both gate
// rendering, with the native splash held until ready (01-phase1-architecture.md
// §3). Once ready, mounts the expo-router Stack wrapped in the OnboardingGate
// route guard. The branded React splash is a page (app/index.tsx).

import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { Stack, router, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { piggyAcceptsContributionsAt, setBudgetAlertActive, useDbBootstrap } from '@/db';
import { decideBudgetAlert } from '@/notifications/budgetAlert';
import { reminderRouteFrom, responseKey } from '@/notifications/deepLink';
import {
  configureNotificationHandler,
  cancelBudgetLowAlert,
  configureNotificationLogging,
  fireBudgetLowAlert,
  rescheduleNotifications,
} from '@/notifications/scheduler';
import { REDISTRIBUTE_ALERT_TYPE } from '@/notifications/redistributeAlert';
import { OnboardingGate, setLaunchRoute, takeLaunchRoute } from '@/state/OnboardingGate';
import { useBucketBalance } from '@/state/useBucketBalance';
import { useForegroundDay } from '@/state/useForegroundDay';
import { useNotificationLog } from '@/state/useNotificationLog';
import { useNotificationPermission } from '@/state/useNotificationPermission';
import { usePiggyData } from '@/state/usePiggyData';
import { useProfile } from '@/state/useProfile';
import { useRecurringTemplates } from '@/state/useRecurringIncomeTotal';
import { useRecurringSettlementStamp } from '@/state/useRecurringSettlementStamp';
import { useSettings } from '@/state/useSettings';
import { fontAssets, useTheme } from '@/theme';
import { setMoneyPrefix } from '@/util/money';

// Configure the foreground notification handler + the persisted-log received
// listener (F-29) once, at module load.
configureNotificationHandler();
configureNotificationLogging();

// Keep the native splash up until we explicitly hide it below.
SplashScreen.preventAutoHideAsync();

// Keeps the money formatters' display symbol in sync with the persisted
// app_settings.currency_symbol (Settings → Currency, PREFIX SWAP ONLY). Reads the
// settings live query and pushes the symbol into the money util on every change.
// Renders nothing — it's a side-effect bridge from reactive state to a module
// global that ~30 formatter call sites read without prop-threading.
function CurrencySync() {
  const settings = useSettings();
  const symbol = settings?.currencySymbol;
  useEffect(() => {
    if (symbol) setMoneyPrefix(symbol);
  }, [symbol]);
  return null;
}

// Keeps the OS-scheduled local notifications in sync with the persisted settings
// + active recurring templates. Reschedules (cancel-all → re-schedule, idempotent)
// whenever the notification-relevant settings or the active-template set changes.
// Renders nothing — a reactive-state → OS-scheduler bridge, parallel to
// CurrencySync. Permission is requested from the Notifications settings screen
// (not here) so the OS prompt only appears when the user enables reminders.
// A permission granted again in the phone's settings re-runs it on the next foreground, so reminders come back without a relaunch (F-79).
function NotificationSync() {
  const settings = useSettings();
  const templates = useRecurringTemplates();
  // Confirming or skipping an occurrence (early or on the day) must drop its reminder (F-39).
  const settlementStamp = useRecurringSettlementStamp();
  // The leftover nudge follows the in-app prompt: a cycle kept in Expense, or no leftover at all, drops it.
  const { dismissedKeys } = useNotificationLog();
  const keptCycles = [...dismissedKeys].filter((k) => k.startsWith(`${REDISTRIBUTE_ALERT_TYPE}:`)).sort().join(',');
  const hasLeftover = useBucketBalance('expense') > 0;
  // A new day seen on foreground re-runs the reconcile, which rolls the dated reminder window forward and re-reads "now" (F-35).
  const today = useForegroundDay();
  // A revoke runs the reconcile too, which cancels everything and schedules nothing, so no stale reminder waits for a re-grant.
  const permissionGranted = useNotificationPermission();
  // A piggy redeemed, deleted, or filled to its goal stops taking contributions, so its reminder must go now, not at the next unrelated reconcile (F-81).
  const contributingPiggies = usePiggyData()
    .active.filter(({ piggy, balance }) => piggyAcceptsContributionsAt(piggy, balance))
    .map(({ piggy }) => piggy.id)
    .join(',');
  // Collapse the inputs the scheduler reads into a stable signature so the effect
  // only re-runs on a real change (not every render).
  const signature = settings
    ? [
        settings.notifySalaryReminders,
        settings.notifyExpenseReminders,
        settings.notifyInvestmentReminders,
        settings.notifyPiggyReminders,
        settings.notifyCycleNudges,
        // Quiet-hours window shifts scheduled reminder times, so it belongs here.
        settings.quietHoursStart,
        settings.quietHoursEnd,
        // Reminder bodies show amounts with this symbol; CurrencySync, mounted just above, has already pushed it into the formatter by the time this runs (F-82).
        settings.currencySymbol,
        // Every template field a reminder reads: whether and when it fires, its deep link, the name + amount in its text (F-80), and the salary marker that picks the salary reminders (F-89).
        templates
          .map((t) => `${t.id}:${t.isActive}:${t.scheduledDay}:${t.bucketType}:${t.piggyBankId}:${t.defaultAmountPaise}:${t.description}:${t.isSalary}`)
          .join(','),
        settlementStamp,
        keptCycles,
        hasLeftover,
        today,
        permissionGranted,
        contributingPiggies,
      ].join('|')
    : null;

  useEffect(() => {
    // Waiting for the first permission read means a cold start reconciles once, not twice.
    if (settings && permissionGranted != null) void rescheduleNotifications(settings);
    // settings intentionally read fresh inside; signature drives re-runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
  return null;
}

// Fires the budget-low alert the instant the live Expense balance crosses below
// the user's threshold. Edge-triggered via a PERSISTED latch (budgetAlertActive):
// warns once per below-threshold episode, re-arms only when the balance recovers
// above the threshold — so it never spams on app boots or unrelated settings
// changes (the old in-reschedule check did both wrong). Renders nothing — a
// reactive-balance → OS-alert bridge, parallel to NotificationSync.
// A crossing seen while notification permission is denied doesn't latch, so a re-grant during the same episode still warns (F-83).
function BudgetAlertSync() {
  const settings = useSettings();
  const expenseBalance = useBucketBalance('expense');
  // An unknown (null) permission counts as denied until the first read lands, which re-runs the effect.
  const canDeliver = useNotificationPermission() === true;

  const enabled = settings?.notifyBudgetAlerts ?? false;
  const threshold = settings?.expenseAlertThresholdPaise ?? 0;
  const latched = settings?.budgetAlertActive ?? false;

  useEffect(() => {
    if (settings == null) return;
    const action = decideBudgetAlert({ enabled, belowThreshold: expenseBalance < threshold, latched, canDeliver });
    if (action === 'fire') {
      // Latch FIRST so a re-render from the write can't double-fire, then alert.
      setBudgetAlertActive(true);
      void fireBudgetLowAlert(expenseBalance, settings);
    } else if (action === 'reset') {
      setBudgetAlertActive(false);
      // Recovered (or disabled) before a quiet-hours-deferred alert went out → drop it.
      void cancelBudgetLowAlert();
    }
  }, [settings, enabled, threshold, latched, expenseBalance, canDeliver]);

  return null;
}

// Deliveries whose tap was already handled (see responseKey). Module-level so a remount (fast refresh, a re-created root) can't replay a tap.
const handledResponses = new Set<string>();

// Opens the screen a reminder points at when the user taps it in the tray (F-30).
// Two sources report taps: the response listener (app running or backgrounded) and the last-response read on mount (the tap that cold-started a killed app); both can report the same tap, so each delivery is handled once.
// A tap that arrives before the app is past the splash is handed to the OnboardingGate, which lands on it instead of Home; otherwise the gate's own redirect would run after it and win.
// Renders nothing — a notification-tap → router bridge, parallel to NotificationSync.
function NotificationResponseSync() {
  const profile = useProfile();
  const segments = useSegments();
  // A ref, not state: a tap only needs to reach the router, never to re-render this bridge.
  const readyRef = useRef(false);

  const first = segments[0] as string | undefined;
  const ready = profile?.onboardingCompleted === true && first !== undefined && first !== 'index' && first !== 'onboarding';
  // Catch a tap reported in the instant between the gate's bounce and `ready` turning true, which the gate never saw.
  useEffect(() => {
    readyRef.current = ready;
    if (!ready) return;
    const missed = takeLaunchRoute();
    if (missed != null) router.push(missed);
  }, [ready]);

  useEffect(() => {
    const accept = (response: Notifications.NotificationResponse | null) => {
      // Only a plain tap on the notification body opens a screen (no action buttons exist today).
      if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
      const { request, date } = response.notification;
      const key = responseKey(request.identifier, date);
      if (handledResponses.has(key)) return;
      handledResponses.add(key);
      // Consumed: a JS reload must not reopen it.
      Notifications.clearLastNotificationResponse();
      const route = reminderRouteFrom(request.content.data);
      if (route == null) return;
      if (readyRef.current) router.push(route);
      else setLaunchRoute(route);
    };
    accept(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(accept);
    return () => sub.remove();
  }, []);

  return null;
}

export default function RootLayout() {
  const theme = useTheme();
  const [loaded, fontError] = useFonts(fontAssets);
  // DB init is the first async op at startup — run migrations + seed singletons.
  const { ready: dbReady, error: dbError } = useDbBootstrap();

  const fontsDone = loaded || fontError;
  const dbDone = dbReady || dbError;

  useEffect(() => {
    // Hide the native splash once fonts AND the data store are ready (or errored,
    // so we never hang).
    if (fontsDone && dbDone) {
      SplashScreen.hideAsync();
    }
  }, [fontsDone, dbDone]);

  // Hold the native splash (render nothing) until both are ready.
  if (!fontsDone || !dbDone) {
    return null;
  }

  // GestureHandlerRootView is required for react-native-gesture-handler's
  // Gesture/GestureDetector API (used by the draggable Slider) to receive touches.
  // KeyboardProvider sits inside it and wraps navigation so KeyboardAwareScrollView
  // (used by OnboardingScreen) can avoid the soft keyboard everywhere.
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <OnboardingGate>
          <CurrencySync />
          <NotificationSync />
          <BudgetAlertSync />
          <NotificationResponseSync />
          {/* Scene-container bg pinned to the page color so root-level route
              transitions (splash → onboarding, pushes over the tabs) never flash
              React Navigation's default white card. */}
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.background } }} />
        </OnboardingGate>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
