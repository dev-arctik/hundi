// src/components/AppBar.tsx
// Top-of-screen header — mirrors design/hundi_design.pen §19 (node M4ZBRU). ONE
// component covering the .pen's three appbar refs (mfqOl default, oAHEc / UCeal
// contextual) via props — Pencil split them into separate refs only because it
// can't parametrize layout/mode. A raised pill holds an optional leading back
// button, the title (or "hundi" wordmark), and trailing actions (icon buttons
// and/or a primary text action). Reuses IconButton / Button / typography.

import { Text, View } from 'react-native';

import { brandGradients, radius, spacing, typography, useTheme } from '@/theme';

import { Button } from './Button';
import { IconButton } from './IconButton';
import { Surface } from './Surface';

const BAR_HEIGHT = 76; // .pen appbar height

// Constant brand red-top (#EF4444) = the .pen's $red-top — the notification badge
// hue (l9NiT ref), constant across modes like the other brand dots.
const BADGE_RED = brandGradients.red[0];

type TrailingAction = {
  icon: string;
  onPress?: () => void;
  /**
   * Optional count badge layered over the icon (the .pen l9NiT bell badge). When
   * > 0 a small red count chip renders at the top-right; falsy/0 hides it.
   */
  badge?: number;
};

type AppBarProps = {
  /** Title text. When omitted and `logo` is set, the "hundi" wordmark shows. */
  title?: string;
  /** Default-mode brand wordmark instead of a plain title (the .pen default). */
  logo?: boolean;
  /** Renders a leading back IconButton; called on press (contextual mode). */
  onBack?: () => void;
  /** Trailing icon-button actions (e.g. notifications, settings, edit, delete). */
  trailingActions?: TrailingAction[];
  /** Trailing primary text action (e.g. "Save") — rendered as a primary Button. */
  primaryAction?: { label: string; onPress?: () => void };
};

export function AppBar({ title, logo = false, onBack, trailingActions, primaryAction }: AppBarProps) {
  const theme = useTheme();

  return (
    <Surface
      elevation="raised"
      radius={radius.pill}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: onBack || primaryAction ? spacing.s3 : spacing.s2,
        height: BAR_HEIGHT,
        paddingVertical: spacing.s4,
        paddingHorizontal: spacing.s5,
        alignSelf: 'stretch',
      }}
    >
      {onBack ? <IconButton name="arrow_back" variant="standard" size="xs" onPress={onBack} /> : null}

      {/* Title / wordmark — fills the space between leading and trailing. */}
      <View style={{ flex: 1 }}>
        <Text style={[typography.h3, { color: theme.textPrimary }]}>
          {logo ? 'hundi' : title}
        </Text>
      </View>

      {/* Trailing actions: icon buttons then an optional primary text action. */}
      {(trailingActions?.length || primaryAction) ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s2 }}>
          {trailingActions?.map((a, i) => (
            // Wrap so the badge can layer over the icon button's top-right corner.
            <View key={`${a.icon}-${i}`}>
              <IconButton name={a.icon} variant="standard" size="xs" onPress={a.onPress} />
              {a.badge ? (
                <View
                  style={{
                    position: 'absolute',
                    top: -2,
                    right: -2,
                    minWidth: 16,
                    height: 16,
                    borderRadius: radius.pill,
                    backgroundColor: BADGE_RED,
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: 4,
                  }}
                >
                  <Text style={[typography.micro, { color: '#FFFFFF' }]}>{a.badge}</Text>
                </View>
              ) : null}
            </View>
          ))}
          {primaryAction ? (
            <Button label={primaryAction.label} variant="primary" size="md" onPress={primaryAction.onPress} />
          ) : null}
        </View>
      ) : null}
    </Surface>
  );
}
