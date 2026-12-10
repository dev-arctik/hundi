// src/app/settings/currency.tsx
// Settings — Currency. Mirrors design/hundi_design.pen frame uSPWu. Picks the
// DISPLAY currency symbol shown across the app — PREFIX SWAP ONLY, no conversion
// (amounts stay in integer paise). A contextual AppBar (back + "Currency", plus a
// Save action that appears once the pick differs from the saved symbol), an info
// banner spelling out "symbol only", then a raised card of currency rows (ListItem
// with a shared RadioControl in its trailing slot — the sole selection indicator,
// no accent-tint backdrop). The pick is LOCAL until Save: Save persists it via
// setCurrencySymbol(); the _layout CurrencySync bridge + money formatters then pick
// it up reactively.

import { useState } from 'react';

import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { AppBar } from '@/components/AppBar';
import { Banner } from '@/components/Banner';
import { DiscardDialog } from '@/components/DiscardDialog';
import { ListItem } from '@/components/ListItem';
import { RadioControl } from '@/components/RadioControl';
import { SettingsGroup } from '@/components/SettingsGroup';
import { CURRENCIES } from '@/core/currencies';
import { useDiscardGuard } from '@/core/useDiscardGuard';
import { setCurrencySymbol } from '@/db';
import { useSettings } from '@/state/useSettings';
import { spacing, useTheme } from '@/theme';

export default function Currency() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const settings = useSettings();

  // Saved symbol from the live settings row (defaults to ₹ before load).
  const savedSymbol = settings?.currencySymbol ?? '₹';
  // Local pick — null until the user taps a row; falls back to the saved symbol for
  // display. Mirrors the Profile screen's dirty-state pattern, so the pick survives
  // the live-settings load without spuriously flagging the screen dirty.
  const [pending, setPending] = useState<string | null>(null);
  const shownSymbol = pending ?? savedSymbol;
  const isDirty = pending != null && pending !== savedSymbol;

  // Unsaved-change guard — backing out (appbar arrow / hardware / gesture) while the
  // pick differs from the saved symbol trips the DiscardDialog, mirroring Edit Profile.
  const guard = useDiscardGuard(isDirty);

  // Save commits the pick (CurrencySync + the money formatters react), then returns to
  // Settings. allowLeave disarms the guard so the post-save back isn't intercepted.
  const onSave = () => {
    if (pending) setCurrencySymbol(pending);
    guard.allowLeave();
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      {/* top-wrap — contextual AppBar: back + "Currency". Save appears only when the
          pick differs from the saved symbol (no Save = nothing to commit). */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar
          title="Currency"
          onBack={() => router.back()}
          primaryAction={isDirty ? { label: 'Save', onPress: onSave } : undefined}
        />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.s5, paddingBottom: spacing.s5 + insets.bottom, gap: spacing.s5 }}
        showsVerticalScrollIndicator={false}
      >
        {/* info banner — clarifies symbol-only, no conversion. */}
        <Banner
          variant="info"
          title="Display symbol only"
          body="Hundi changes the currency symbol shown across the app. Your amounts are not converted."
        />

        {/* currency-card — one selectable row per option. The trailing RadioControl is
            the ONLY active indicator (no accent-tint row backdrop). */}
        <SettingsGroup>
          {CURRENCIES.map((c) => (
            <ListItem
              key={c.code}
              icon={c.icon}
              iconColor={theme.accent}
              headline={c.name}
              supporting={c.code}
              trailingNode={<RadioControl selected={c.symbol === shownSymbol} />}
              onPress={() => setPending(c.symbol)}
            />
          ))}
        </SettingsGroup>
      </ScrollView>

      {/* Discard warning when backing out with an unsaved currency pick. */}
      <DiscardDialog
        visible={guard.pendingAction != null}
        title="Discard currency change?"
        body="Your new currency won't be saved."
        onKeep={guard.keep}
        onDiscard={guard.discard}
      />
    </View>
  );
}
