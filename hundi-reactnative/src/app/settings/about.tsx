// src/app/settings/about.tsx
// Settings — About. Mirrors design/hundi_design.pen frame u34Ib2. Static brand /
// legal / support screen: a hero (Logo + wordmark + tagline + version from
// expo-constants), a "Free, forever" success banner, a LEGAL group (Privacy
// Policy, Terms of Use → external links), a SUPPORT group (Rate Hundi → Play
// Store, Share with a friend → native share sheet), the Hundi origin note, and a
// "Made with care in India" footer. No form, no DB writes — pure presentation +
// outbound links.

import { Linking, ScrollView, Share, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Constants from 'expo-constants';

import { AppBar } from '@/components/AppBar';
import { Banner } from '@/components/Banner';
import { ListItem } from '@/components/ListItem';
import { Logo } from '@/components/Logo';
import { SettingsGroup } from '@/components/SettingsGroup';
import { spacing, typography, useTheme } from '@/theme';

// Outbound destinations. Placeholders until the real URLs exist — opening a
// missing page is harmless (the browser shows a 404), and the Play Store id
// resolves once the app is published under this package.
const PRIVACY_URL = 'https://hundi.app/privacy';
const TERMS_URL = 'https://hundi.app/terms';
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.hundi.app';

export default function About() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  // Version from app.json via expo-constants (single source — no hardcoded copy).
  const version = Constants.expoConfig?.version ?? '1.0.0';

  const openUrl = (url: string) => {
    Linking.openURL(url).catch(() => {
      // Swallow — a missing handler/page shouldn't crash the screen.
    });
  };

  const shareApp = () => {
    Share.share({
      message: `Hundi — a manual-first personal finance manager. Take control of your money: ${PLAY_STORE_URL}`,
    }).catch(() => {});
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
      {/* top-wrap — contextual AppBar: back + "About". */}
      <View style={{ paddingHorizontal: spacing.s4, paddingTop: spacing.s4, paddingBottom: spacing.s2 }}>
        <AppBar title="About" onBack={() => router.back()} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.s5, paddingBottom: spacing.s5 + insets.bottom, gap: spacing.s5 }}
        showsVerticalScrollIndicator={false}
      >
        {/* hero — logo + wordmark + tagline + version. */}
        <View style={{ alignItems: 'center', gap: spacing.s3, paddingVertical: spacing.s4 }}>
          <Logo size="lg" />
          <Text style={[typography.h2, { color: theme.textPrimary }]}>Hundi</Text>
          <Text style={[typography.caption, { color: theme.textSecondary }]}>Personal Finance Manager</Text>
          <Text style={[typography.micro, { color: theme.textSecondary }]}>Version {version}</Text>
        </View>

        {/* free-forever success banner. */}
        <Banner
          variant="success"
          title="Free, forever"
          body="No ads, no subscriptions, no selling your data. Hundi stays free."
        />

        {/* LEGAL group. */}
        <SettingsGroup label="LEGAL">
          <ListItem icon="privacy_tip" headline="Privacy Policy" chevron onPress={() => openUrl(PRIVACY_URL)} />
          <ListItem icon="description" headline="Terms of Use" chevron onPress={() => openUrl(TERMS_URL)} />
        </SettingsGroup>

        {/* SUPPORT group. */}
        <SettingsGroup label="SUPPORT">
          <ListItem icon="star" headline="Rate Hundi" chevron onPress={() => openUrl(PLAY_STORE_URL)} />
          <ListItem icon="share" headline="Share with a friend" chevron onPress={shareApp} />
        </SettingsGroup>

        {/* origin note — centered, muted. */}
        <View style={{ paddingHorizontal: spacing.s2 }}>
          <Text style={[typography.caption, { color: theme.textSecondary, textAlign: 'center' }]}>
            &quot;Hundi&quot; — named after the medieval Indian bill of exchange, and the temple collection box that
            inspired the Piggy Bank.
          </Text>
        </View>

        {/* footer. */}
        <View style={{ alignItems: 'center', paddingVertical: spacing.s2 }}>
          <Text style={[typography.micro, { color: theme.textMuted }]}>Made with care in India</Text>
        </View>
      </ScrollView>
    </View>
  );
}
