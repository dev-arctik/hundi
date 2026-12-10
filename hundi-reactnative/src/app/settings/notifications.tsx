// src/app/settings/notifications.tsx
// Settings — Notifications. Mirrors design/hundi_design.pen frame Fybxj. Toggle
// rows bound to app_settings notify_* columns (reactive via useSettings, written
// via updateNotificationSettings) + the expense-alert threshold + quiet hours.
// Enabling any reminder requests OS permission and only saves it ON once permission is granted, so a denied toggle stays off (F-31).
// While the phone blocks notifications (never allowed, or revoked later in system settings) every switch shows OFF and a banner offers to allow them; the saved choices are untouched and show again once permission is back (F-79).
// The actual scheduling is done by the NotificationSync bridge (_layout) → src/notifications/scheduler.ts on every settings change.
//
// QUIET HOURS: the toggle sets a default 22:00–07:00 window (on) / null (off);
// the Window row is tappable (when on) and opens the TimePicker to edit custom
// start/end times. The scheduler shifts any reminder landing inside the window to
// the window's end (src/notifications/quietHours.ts).

import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Collapsible } from '@/components/Collapsible';
import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { SettingsGroup } from '@/components/SettingsGroup';
import { Surface } from '@/components/Surface';
import { Switch } from '@/components/Switch';
import { TextField } from '@/components/TextField';
import { TimePicker } from '@/components/TimePicker';
import { updateNotificationSettings } from '@/db';
import type { NotificationSettingsPatch } from '@/db';
import { isEmptyQuietWindow } from '@/notifications/quietHours';
import { askForNotificationPermission, refreshNotificationPermission, useNotificationPermission } from '@/state/useNotificationPermission';
import { useSettings } from '@/state/useSettings';
import { radius, spacing, typography, useTheme } from '@/theme';
import { getMoneyPrefix } from '@/util/money';
import { MONEY_KEYBOARD, formatMoneyInput, paiseToMoneyInput, parseMoneyInput } from '@/util/moneyInput';

// Default quiet-hours window when the toggle is switched on (the .pen shows
// 10 PM – 7 AM). Stored as 'HH:MM' 24h strings.
const QUIET_START = '22:00';
const QUIET_END = '07:00';
// Why a start == end window is refused: it covers no time, so the scheduler would silence nothing (F-34).
const EMPTY_WINDOW_ERROR = "Start and end can't be the same time";

// "10 PM – 7 AM" — humanize the stored 24h window for the read-only summary.
function formatWindow(start: string, end: string): string {
  const to12 = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    const ampm = h < 12 ? 'AM' : 'PM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return m === 0 ? `${h12} ${ampm}` : `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
  };
  return `${to12(start)} – ${to12(end)}`;
}

// A toggle row — icon tile + headline + supporting + trailing Switch. Mirrors the
// .pen W6nDK row with a Pde3w switch in its trailing slot.
function ToggleRow({
  icon,
  headline,
  supporting,
  value,
  onValueChange,
}: {
  icon: string;
  headline: string;
  supporting: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.s3,
        paddingVertical: 10,
        paddingHorizontal: spacing.s2,
        alignSelf: 'stretch',
      }}
    >
      {/* Leading icon in a real neumorphic inset well — matches the main
          Settings page's ListItem rows (Surface insetSm, 40px, radius.sm). */}
      <Surface
        elevation="insetSm"
        radius={radius.sm}
        style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name={icon} size={20} color={theme.accent} />
      </Surface>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[typography.body, { fontFamily: typography.label.fontFamily, color: theme.textPrimary }]}>
          {headline}
        </Text>
        <Text style={[typography.caption, { color: theme.textSecondary }]}>{supporting}</Text>
      </View>
      <Switch value={value} onValueChange={onValueChange} />
    </View>
  );
}

export default function NotificationsSettings() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  // Re-read on every foreground, so a permission revoked or re-granted in the phone's settings shows here on return.
  const permissionGranted = useNotificationPermission();

  // "Enable in OS settings" prompt when the user toggles something on but the OS
  // has denied permission.
  const [permPromptOpen, setPermPromptOpen] = useState(false);
  // Local mirror of the threshold field text (rupees), seeded from settings.
  const [thresholdText, setThresholdText] = useState<string | null>(null);
  // Set when a commit was refused (empty or ₹0); the typed text stays visible under the error.
  const [thresholdInvalid, setThresholdInvalid] = useState(false);
  // The latest unsaved threshold edit, readable after unmount.
  // Leaving the screen with the keyboard still up unmounts the field without a blur, so the unmount commit below saves it instead (F-33).
  const pendingThresholdRef = useRef<string | null>(null);
  useEffect(
    () => () => {
      const paise = pendingThresholdRef.current == null ? null : parseMoneyInput(pendingThresholdRef.current);
      // An invalid edit is dropped on the way out: the saved threshold stays as it was.
      if (paise != null) updateNotificationSettings({ expenseAlertThresholdPaise: paise });
    },
    [],
  );
  // Quiet-hours window editor.
  const [timePickerOpen, setTimePickerOpen] = useState(false);

  if (!settings) {
    return <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }} />;
  }

  // Persist a patch; if turning a reminder ON, ensure OS permission first.
  const patch = (p: NotificationSettingsPatch) => updateNotificationSettings(p);

  // Ask for permission when it's missing; a refusal opens the "Open settings" dialog instead.
  // The answer is re-read into the shared permission state, so this screen and NotificationSync both act on it right away.
  const ensurePermission = async (): Promise<boolean> => {
    if (await refreshNotificationPermission()) return true;
    if (await askForNotificationPermission()) return true;
    setPermPromptOpen(true);
    return false;
  };

  // Turning any toggle ON: request permission if not yet granted.
  // If it's denied, prompt to enable it in OS settings and leave the toggle OFF: an ON switch that schedules nothing would claim reminders the phone will never show.
  const setToggle = async (key: keyof NotificationSettingsPatch, next: boolean) => {
    if (next && !(await ensurePermission())) return;
    patch({ [key]: next });
  };

  // Blocked = the phone refuses notifications right now; unknown (first read in flight) shows the saved values rather than flashing OFF.
  const blocked = permissionGranted === false;
  // What a switch shows: the saved choice, unless the phone would drop it anyway.
  const shown = (saved: boolean) => saved && !blocked;

  // Display text carries Indian-grouped commas + paise ("80,000.50"); parseMoneyInput recovers exact paise on commit.
  const thresholdRupees = paiseToMoneyInput(settings.expenseAlertThresholdPaise);
  const thresholdValue = thresholdText ?? thresholdRupees;

  const onThresholdChange = (text: string) => {
    const next = formatMoneyInput(text, thresholdValue);
    pendingThresholdRef.current = next;
    setThresholdText(next);
    setThresholdInvalid(false);
  };
  // Runs on blur, and the keyboard's Done blurs the field, so both paths land here.
  // Saves only an amount above ₹0 (parseMoneyInput is null for empty or zero); otherwise it flags the field and keeps the saved value.
  // Clearing the pending edit makes a second call (Done, then the blur after it) a no-op.
  const commitThreshold = () => {
    const pending = pendingThresholdRef.current;
    if (pending == null) return;
    const paise = parseMoneyInput(pending);
    if (paise == null) {
      setThresholdInvalid(true);
      return;
    }
    pendingThresholdRef.current = null;
    patch({ expenseAlertThresholdPaise: paise });
    setThresholdText(null);
  };
  // A ₹0 threshold saved before this check existed shows the same error until it's fixed.
  const thresholdError =
    thresholdInvalid || (thresholdText == null && settings.expenseAlertThresholdPaise <= 0)
      ? `Enter an amount above ${getMoneyPrefix()}0`
      : undefined;

  const quietOn = settings.quietHoursStart != null && settings.quietHoursEnd != null;
  // A same-time window saved before the picker refused one stays ON but is flagged on the Window row, since it silences nothing.
  // Flipping it OFF instead would contradict the switch the user set, without saying why.
  const quietEmpty = quietOn && isEmptyQuietWindow(settings.quietHoursStart, settings.quietHoursEnd);
  const setQuiet = (next: boolean) =>
    patch(
      next
        ? { quietHoursStart: QUIET_START, quietHoursEnd: QUIET_END }
        : { quietHoursStart: null, quietHoursEnd: null },
    );

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      {/* top-wrap — contextual AppBar: back + "Notifications". */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title="Notifications" onBack={() => router.back()} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.s5, paddingBottom: spacing.s5 + insets.bottom, gap: spacing.s5 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Permission blocked — says why nothing will arrive and offers the same ask → "Open settings" path as the switches. */}
        {blocked ? (
          <View style={{ gap: spacing.s3, alignItems: 'flex-start' }}>
            <Banner
              variant="warn"
              icon="notifications_off"
              title="Notifications are off for Hundi"
              body="Your phone is blocking them, so no reminders will arrive. Your choices below are kept and come back once you allow notifications."
            />
            <Button label="Allow notifications" variant="secondary" size="sm" onPress={() => void ensurePermission()} />
          </View>
        ) : null}

        {/* how-reminders-work info banner. */}
        <Banner
          variant="info"
          title="How reminders work"
          body="Salary gets a heads-up the day before. Every due item is reminded on its date at 9 AM."
        />

        {/* RECURRING REMINDERS. */}
        <SettingsGroup label="RECURRING REMINDERS">
          <ToggleRow
            icon="payments"
            headline="Recurring salary"
            supporting="Salary & paydays"
            value={shown(settings.notifySalaryReminders)}
            onValueChange={(v) => setToggle('notifySalaryReminders', v)}
          />
          <ToggleRow
            icon="receipt_long"
            headline="Recurring expenses"
            supporting="Bills like rent & utilities"
            value={shown(settings.notifyExpenseReminders)}
            onValueChange={(v) => setToggle('notifyExpenseReminders', v)}
          />
          <ToggleRow
            icon="trending_up"
            headline="Recurring SIPs"
            supporting="Monthly investments"
            value={shown(settings.notifyInvestmentReminders)}
            onValueChange={(v) => setToggle('notifyInvestmentReminders', v)}
          />
          <ToggleRow
            icon="savings"
            headline="Piggy bank contributions"
            supporting="Custom-date piggy goals"
            value={shown(settings.notifyPiggyReminders)}
            onValueChange={(v) => setToggle('notifyPiggyReminders', v)}
          />
        </SettingsGroup>

        {/* ALERTS — budget-low toggle + threshold + month-end leftover. */}
        <SettingsGroup label="ALERTS">
          {/* Budget toggle + its threshold field are ONE group child so the
              group's auto-divider doesn't split the toggle from its own field. */}
          <View>
            <ToggleRow
              icon="warning"
              headline="Budget running low"
              supporting="Warns when your Expense balance drops below your set amount"
              value={shown(settings.notifyBudgetAlerts)}
              onValueChange={(v) => setToggle('notifyBudgetAlerts', v)}
            />
            {/* threshold field — only meaningful while the toggle is on; it
                smoothly collapses out (height + fade) when the alert is off. */}
            <Collapsible expanded={shown(settings.notifyBudgetAlerts)}>
              <View style={{ paddingHorizontal: spacing.s2, paddingBottom: spacing.s2 }}>
                <TextField
                  label="ALERT WHEN EXPENSE DROPS BELOW"
                  prefix={getMoneyPrefix()}
                  value={thresholdValue}
                  onChangeText={onThresholdChange}
                  onBlur={commitThreshold}
                  keyboardType={MONEY_KEYBOARD}
                  helper="You'll get a heads-up before your Expense bucket hits this"
                  error={thresholdError}
                />
              </View>
            </Collapsible>
          </View>
          <ToggleRow
            icon="account_balance_wallet"
            headline="Month-end leftover"
            supporting="Redistribute leftover Expense at cycle-end"
            value={shown(settings.notifyCycleNudges)}
            onValueChange={(v) => setToggle('notifyCycleNudges', v)}
          />
        </SettingsGroup>

        {/* QUIET HOURS — toggle + tappable window editor (opens the TimePicker). */}
        <SettingsGroup label="QUIET HOURS">
          <ToggleRow
            icon="bedtime"
            headline="Silence overnight"
            supporting="Mute alerts during the window below"
            value={quietOn}
            onValueChange={setQuiet}
          />
          {/* Window row — tappable to edit while quiet hours are on; the trailing
              chevron signals it opens the picker. Disabled (dimmed) when off. */}
          <Pressable
            onPress={quietOn ? () => setTimePickerOpen(true) : undefined}
            disabled={!quietOn}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.s3,
              paddingVertical: 10,
              paddingHorizontal: spacing.s2,
              borderRadius: radius.sm,
              opacity: quietOn ? 1 : 0.4,
              backgroundColor: pressed ? theme.focusRing : undefined,
            })}
          >
            <Surface
              elevation="insetSm"
              radius={radius.sm}
              style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon name="schedule" size={20} color={theme.accent} />
            </Surface>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[typography.body, { fontFamily: typography.label.fontFamily, color: theme.textPrimary }]}>
                Window
              </Text>
              <Text style={[typography.caption, { color: quietEmpty ? theme.red : theme.textSecondary }]}>
                {quietEmpty ? 'Silences nothing. Tap to fix' : 'No alerts during this range'}
              </Text>
            </View>
            <Text style={[typography.caption, { fontFamily: typography.label.fontFamily, color: theme.textSecondary }]}>
              {formatWindow(settings.quietHoursStart ?? QUIET_START, settings.quietHoursEnd ?? QUIET_END)}
            </Text>
            {quietOn ? <Icon name="chevron_right" size={20} color={theme.textMuted} /> : null}
          </Pressable>
        </SettingsGroup>
      </ScrollView>

      {/* OS-permission prompt — shown if a toggle is turned on but permission is denied.
          The toggle stays off; the user turns it on again after granting permission. */}
      <Dialog
        visible={permPromptOpen}
        onClose={() => setPermPromptOpen(false)}
        title="Allow notifications?"
        body="Hundi needs notification permission to send reminders. Enable it in your phone's settings, then come back."
        actions={[
          { label: 'Not now', variant: 'ghost', onPress: () => setPermPromptOpen(false) },
          {
            label: 'Open settings',
            variant: 'primary',
            onPress: () => {
              setPermPromptOpen(false);
              Linking.openSettings().catch(() => {});
            },
          },
        ]}
      />

      {/* Quiet-hours window editor — commits both times in one patch; a same-time window is refused and the previous one kept. */}
      <TimePicker
        visible={timePickerOpen}
        onClose={() => setTimePickerOpen(false)}
        startValue={settings.quietHoursStart ?? QUIET_START}
        endValue={settings.quietHoursEnd ?? QUIET_END}
        onSave={(start, end) => patch({ quietHoursStart: start, quietHoursEnd: end })}
        validate={(start, end) => (isEmptyQuietWindow(start, end) ? EMPTY_WINDOW_ERROR : null)}
      />
    </View>
  );
}
