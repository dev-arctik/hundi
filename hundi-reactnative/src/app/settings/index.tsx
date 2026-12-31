// src/app/settings/index.tsx
// Settings — Main. Mirrors design/hundi_design.pen frame kHapz. The config hub
// reached from the gear in every tab's AppBar (router.push('/settings')). A
// contextual AppBar (back + "Settings"), then grouped neumorphic cards:
//   • profile-card — 3-line ListItem → /settings/profile
//   • MONEY — Income Split → /edit-split · Currency → /settings/currency ·
//             Manage Recurrings → /settings/recurrings
//   • CATEGORIES & TAGS — 5 taxonomy rows w/ live counts → Manage List per taxonomy
//   • NOTIFICATIONS — Notifications & Reminders → /settings/notifications (quiet
//             hours is a section inside that screen, not a separate row)
//   • DATA — Import & Export → /settings/import-export
//   • ABOUT — About Hundi → /settings/about, plus "Check for updates" (on-demand GitHub release check, then download and install; app version also in the footer line)
// All destinations are built and navigate. All values are reactive (useProfile /
// useSettings / useCategories); writes happen on the sub-screens, never here.

import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { ListItem } from '@/components/ListItem';
import { SettingsGroup } from '@/components/SettingsGroup';
import { Surface } from '@/components/Surface';
import { UpdateRow } from '@/components/UpdateRow';
import { currencyForSymbol } from '@/core/currencies';
import { TAXONOMIES, taxonomyMeta } from '@/core/taxonomies';
import type { Taxonomy } from '@/db';
import { useCategories } from '@/state/useCategories';
import { useProfile } from '@/state/useProfile';
import { useSettings } from '@/state/useSettings';
import { radius, spacing, typography, useTheme } from '@/theme';
import { APP_VERSION_LABEL } from '@/updates/appVersion';
import type { CheckStatus } from '@/updates/updateStore';
import { useUpdateCheck } from '@/updates/useUpdateCheck';

// Copy for the "Check for updates" row while there is no update to offer.
const CHECK_ROW_COPY: Record<CheckStatus, { headline: string; supporting: string }> = {
  idle: { headline: 'Check for updates', supporting: `Version ${APP_VERSION_LABEL} installed` },
  checking: { headline: 'Check for updates', supporting: 'Checking…' },
  upToDate: { headline: "You're up to date", supporting: `Version ${APP_VERSION_LABEL} is the latest` },
  failed: { headline: "Couldn't check for updates", supporting: 'Check your connection and tap to try again' },
};

// The update row: the on-demand check (which ignores the daily limit), or the update itself once one is known.
// Its own component so download progress re-renders only this row, not the whole screen.
function UpdateSettingsRow() {
  const { update, status, check } = useUpdateCheck();
  if (update) {
    return <UpdateRow view={update.view} onStart={update.start} onCancel={update.cancel} onOpenInBrowser={update.openInBrowser} />;
  }
  return <ListItem icon="system_update" {...CHECK_ROW_COPY[status]} onPress={status === 'checking' ? undefined : check} />;
}

// Capitalize a stored work_profile enum ("salaried" → "Salaried") for display.
function titleCase(s: string | null | undefined): string {
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function SettingsMain() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const profile = useProfile();
  const settings = useSettings();

  // Live category counts per taxonomy for the CATEGORIES & TAGS rows. The 5 hooks
  // run unconditionally (top-level) and feed a count lookup the hub maps over.
  const counts: Record<Taxonomy, number> = {
    income: useCategories('income').length,
    expense: useCategories('expense').length,
    payment_method: useCategories('payment_method').length,
    spend_reason: useCategories('spend_reason').length,
    investment_type: useCategories('investment_type').length,
  };

  // Profile-card supporting line: "Salaried · Age 28" (drops missing parts).
  const work = titleCase(profile?.workProfile);
  const agePart = profile?.age != null ? `Age ${profile.age}` : '';
  const profileMeta = [work, agePart].filter(Boolean).join(' · ');

  // MONEY rows: split as "60 · 30 · 10"; currency as "₹ INR".
  const split = settings
    ? `${settings.expensesPct} · ${settings.investmentsPct} · ${settings.savingsPct}`
    : '— · — · —';
  const currency = currencyForSymbol(settings?.currencySymbol);
  const currencyValue = `${currency.symbol} ${currency.code}`;

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      {/* top-wrap — contextual AppBar: back + "Settings", no trailing actions. */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title="Settings" onBack={() => router.back()} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.s5, paddingBottom: spacing.s5 + insets.bottom, gap: spacing.s5 }}
        showsVerticalScrollIndicator={false}
      >
        {/* profile-card — 3-line nav row into the Profile editor. */}
        <Surface elevation="raised" radius={radius.md} style={{ padding: spacing.s2, alignSelf: 'stretch' }}>
          <ListItem
            icon="person"
            headline={profile?.name || 'Your profile'}
            supporting={profileMeta || 'Tap to edit your details'}
            supporting2={profileMeta ? 'Tap to edit your details' : undefined}
            chevron
            onPress={() => router.push('/settings/profile')}
          />
        </Surface>

        {/* MONEY */}
        <SettingsGroup label="MONEY">
          <ListItem
            icon="pie_chart"
            iconColor={theme.accent}
            headline="Income Split"
            supporting="How each income divides"
            trailing={split}
            trailingColor={theme.textSecondary}
            onPress={() => router.push('/edit-split')}
          />
          <ListItem
            icon="currency_rupee"
            iconColor={theme.accent}
            headline="Currency"
            supporting="Symbol shown across the app"
            trailing={currencyValue}
            trailingColor={theme.textSecondary}
            onPress={() => router.push('/settings/currency')}
          />
          <ListItem
            icon="event_repeat"
            headline="Manage Recurrings"
            supporting="Salaries, bills & SIPs that repeat"
            chevron
            onPress={() => router.push('/settings/recurrings')}
          />
        </SettingsGroup>

        {/* CATEGORIES & TAGS — 5 taxonomy rows, live counts, → Manage List. */}
        <SettingsGroup label="CATEGORIES & TAGS">
          {TAXONOMIES.map((tax) => {
            const meta = taxonomyMeta(tax);
            return (
              <ListItem
                key={tax}
                icon={meta.hubIcon}
                iconColor={theme.accent}
                headline={meta.title}
                supporting={meta.hubSupporting}
                trailing={`${counts[tax]}`}
                trailingColor={theme.textSecondary}
                onPress={() => router.push(`/settings/categories/${tax}`)}
              />
            );
          })}
        </SettingsGroup>

        {/* NOTIFICATIONS — reminders, alerts + quiet hours all live on one screen. */}
        <SettingsGroup label="NOTIFICATIONS">
          <ListItem
            icon="notifications"
            headline="Notifications & Reminders"
            supporting="Salary, recurrings, alerts & quiet hours"
            chevron
            onPress={() => router.push('/settings/notifications')}
          />
        </SettingsGroup>

        {/* DATA — local backup / restore. */}
        <SettingsGroup label="DATA">
          <ListItem
            icon="swap_vert"
            headline="Import & Export"
            supporting="Back up or restore your data"
            chevron
            onPress={() => router.push('/settings/import-export')}
          />
        </SettingsGroup>

        {/* ABOUT — About screen (brand/legal/support). Version lives in the footer. */}
        <SettingsGroup label="ABOUT">
          <ListItem
            icon="info"
            headline="About Hundi"
            supporting="Version, legal & credits"
            chevron
            onPress={() => router.push('/settings/about')}
          />
          <UpdateSettingsRow />
        </SettingsGroup>

        {/* footer — free-forever line + app version. */}
        <View style={{ alignItems: 'center', paddingVertical: spacing.s4 }}>
          <Text style={[typography.caption, { color: theme.textMuted }]}>
            {`Hundi v${APP_VERSION_LABEL} — free forever · made in India`}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
