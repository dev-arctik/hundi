// src/app/(tabs)/_layout.tsx
// Persistent SWIPEABLE bottom-tab scaffold for the 5 primary destinations
// (home / income / spend / invest / save). Built on expo-router's JS TopTabs
// (the vendored material-top-tabs navigator, backed by react-native-pager-view)
// with the bar pinned to the BOTTOM and our neumorphic BottomNav as the custom
// tabBar. Pages drag horizontally to switch tabs (finger-follow); tapping a tab
// jumps to it. All 5 screens stay mounted (lazy:false) so swiping never
// re-resolves data or flashes an empty state.
//
// BOTH chrome pieces are persistent (rendered ONCE here, outside the pager) so
// they don't slide with the swipe: the AppBar header on top and the BottomNav on
// the bottom. The header's bell badge shows the GLOBAL pending-confirmation count, plus one for an app update
// (it routes to the shared /notifications), so it's identical on every tab.
// The daily update check starts here too, next to the bell that announces what it finds.
//
// Detail/add/transfer routes live OUTSIDE this group as root Stack siblings, so
// they push OVER the whole scaffold.

import { DefaultTheme, ThemeProvider, router } from 'expo-router';
import { TopTabs, type MaterialTopTabBarProps } from 'expo-router/js-top-tabs';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBar } from '@/components/AppBar';
import { BottomNav, NavTab } from '@/components/BottomNav';
import { usePendingConfirmations } from '@/state/usePendingConfirmations';
import { spacing, useTheme } from '@/theme';
import { useAutoUpdateCheck, useHasUpdateNotice } from '@/updates/useUpdateCheck';

// The 5 tab routes, in registration order. Each name MUST match both a file in
// this directory (home.tsx, income.tsx, …) AND a key in BottomNav's TABS.
const TAB_NAMES: NavTab[] = ['home', 'income', 'spend', 'invest', 'save'];

// React Navigation's material-top-tabs navigator paints its scene with the active
// theme's colors.background (a light default, independent of our Stack's
// contentStyle). Left opaque, that layer sits over our TabsLayout scaffold and
// clips the floating AppBar/BottomNav shadows (and shows the wrong color in dark
// mode). Pinning it TRANSPARENT lets the single scaffold (theme.background) show
// through the pager so the chrome shadows render onto it. Only colors.background is
// overridden; our UI never reads the other nav-theme colors (custom components +
// @/theme everywhere).
const TRANSPARENT_NAV_THEME = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: 'transparent' },
};

// Persistent top header — the wordmark AppBar with a notifications bell + settings.
// Rendered once above the pager so it stays put while tabs swipe underneath. The
// bell badge is the global count of pending confirmations across all buckets, plus one while an app update is waiting.
// Like a confirmation, an update stays counted after the Center is opened, until it is installed or skipped.
function PersistentHeader() {
  const insets = useSafeAreaInsets();
  const pendingCount = usePendingConfirmations().length;
  const updateCount = useHasUpdateNotice() ? 1 : 0;

  return (
    // Transparent surrounding — the AppBar floats on the shared TabsLayout scaffold
    // so its raised shadow bleeds onto the scaffold instead of being clipped by an
    // opaque header background (which the pager below would otherwise paint over).
    <View
      style={{
        backgroundColor: 'transparent',
        paddingTop: insets.top + spacing.s4,
        paddingHorizontal: spacing.s4,
        paddingBottom: spacing.s2,
      }}
    >
      <AppBar
        logo
        trailingActions={[
          { icon: 'notifications', onPress: () => router.push('/notifications'), badge: pendingCount + updateCount },
          { icon: 'settings', onPress: () => router.push('/settings') },
        ]}
      />
    </View>
  );
}

// Custom tabBar — wraps the shared neumorphic BottomNav. It derives the active tab
// from the focused route and navigates THROUGH the navigator (which also drives the
// swipe pager). BottomNav renders from its OWN 5-key TABS list, so the bar always
// shows exactly 5 items regardless of the navigator's route set.
function ScaffoldTabBar({ state, navigation }: MaterialTopTabBarProps) {
  const insets = useSafeAreaInsets();

  // Dev guard: the navigator must register all 5 nav tabs, else a press/swipe would
  // target a non-existent route. Fails loudly if a route ever leaks in/out.
  if (__DEV__) {
    const names = state.routes.map((r: { name: string }) => r.name);
    const missing = TAB_NAMES.filter((t) => !names.includes(t));
    if (missing.length) {
      console.error(`[tabs] BottomNav tabs missing from navigator: ${missing.join(', ')}`);
    }
  }

  const active = state.routes[state.index]?.name as NavTab;

  const onTabPress = (tab: NavTab) => {
    const route = state.routes.find((r: { name: string; key: string }) => r.name === tab);
    if (!route) return;
    const isFocused = active === tab;
    // tabPress is cancelable (matches the default tab button); otherwise jump to the
    // target tab — the navigator animates the pager across.
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!isFocused && !event.defaultPrevented) {
      navigation.navigate(route.name);
    }
  };

  // The nav-wrap padding: horizontal gutter + a small top gap + the safe-area bottom.
  // Transparent surrounding — same reason as the header: the BottomNav floats on the
  // scaffold so its shadow (and the body button's down-shadow above it) aren't
  // clipped by an opaque footer background.
  return (
    <View
      style={{
        backgroundColor: 'transparent',
        paddingHorizontal: spacing.s4,
        paddingTop: spacing.s2,
        paddingBottom: spacing.s4 + insets.bottom,
      }}
    >
      <BottomNav active={active} onTabPress={onTabPress} />
    </View>
  );
}

export default function TabsLayout() {
  const theme = useTheme();
  useAutoUpdateCheck();

  // Header (fixed) → swipe pager (fills) → BottomNav (custom tabBar, fixed). Only
  // the pager swipes; both chrome pieces stay put.
  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <PersistentHeader />
      {/* Transparent nav theme → the pager scene shows the scaffold, not React
          Navigation's opaque (light) default, so chrome shadows aren't clipped. */}
      <ThemeProvider value={TRANSPARENT_NAV_THEME}>
        <TopTabs
          tabBar={(props: MaterialTopTabBarProps) => <ScaffoldTabBar {...props} />}
          tabBarPosition="bottom"
          // Transparent scene wrapper so the navigator doesn't paint an opaque layer
          // between the header and footer that would clip the chrome shadows. The
          // single TabsLayout scaffold provides the background for every tab.
          sceneContainerStyle={{ backgroundColor: 'transparent' }}
          screenOptions={{ swipeEnabled: true, lazy: false }}
        >
          <TopTabs.Screen name="home" />
          <TopTabs.Screen name="income" />
          <TopTabs.Screen name="spend" />
          <TopTabs.Screen name="invest" />
          <TopTabs.Screen name="save" />
        </TopTabs>
      </ThemeProvider>
    </View>
  );
}
