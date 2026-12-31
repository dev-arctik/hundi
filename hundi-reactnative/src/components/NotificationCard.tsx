// src/components/NotificationCard.tsx
// One card in the Notification Center (design/hundi_design.pen card-* in frame iydGo): icon tile, title, body, optional extra content, and a row of actions.
// `dimmed` is the flat, informational look of EARLIER history (.pen z9U421); otherwise it is a raised neumorphic card.
// Shared by the feed's cards (app/notifications.tsx) and the app-update card (UpdateCard), so they always look alike.

import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { radius, spacing, typography, useShadows, useTheme } from '@/theme';

import { Button } from './Button';
import { Icon } from './Icon';
import { Surface } from './Surface';

export type NotificationCardAction = {
  label: string;
  /** The one main action; the rest render as ghost buttons. */
  primary?: boolean;
  /** De-emphasized ghost label. */
  muted?: boolean;
  onPress: () => void;
};

type NotificationCardProps = {
  /** Material Symbols Rounded ligature for the leading tile. */
  icon: string;
  iconColor: string;
  title: string;
  body: string;
  /** Relative time, shown on history cards. */
  timeAgo?: string;
  /** Makes the icon + text area tappable. */
  onPress?: () => void;
  /** Left to right; ignored when `dimmed`. */
  actions?: NotificationCardAction[];
  dimmed?: boolean;
  /** Extra content between the text and the actions, e.g. download progress. */
  children?: ReactNode;
};

export function NotificationCard({
  icon,
  iconColor,
  title,
  body,
  timeAgo,
  onPress,
  actions = [],
  dimmed = false,
  children,
}: NotificationCardProps) {
  const theme = useTheme();
  const shadows = useShadows();

  // The leading icon tile + text column (the .pen row-content / main-col).
  const headerInner = (
    <View style={{ flexDirection: 'row', gap: spacing.s3, alignSelf: 'stretch' }}>
      {/* icon-tile — inset circular well holding the tone-colored glyph. */}
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: radius.pill,
          backgroundColor: shadows.insetFill,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} size={18} color={iconColor} />
      </View>

      <View style={{ flex: 1, gap: 2 }}>
        {/* title row — title + optional timestamp (EARLIER cards show the time). */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s2 }}>
          <Text
            style={[
              typography.body,
              { flex: 1, fontFamily: typography.label.fontFamily, color: theme.textPrimary },
            ]}
          >
            {title}
          </Text>
          {timeAgo ? <Text style={[typography.micro, { color: theme.textSecondary }]}>{timeAgo}</Text> : null}
        </View>
        <Text style={[typography.caption, { color: theme.textSecondary }]}>{body}</Text>
      </View>
    </View>
  );

  // Tappable only when there is somewhere to go; dims on press.
  const header = onPress ? (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      {headerInner}
    </Pressable>
  ) : (
    headerInner
  );

  if (dimmed) {
    return (
      <View
        style={{
          backgroundColor: theme.surface,
          borderRadius: radius.md,
          padding: spacing.s4,
          opacity: 0.85,
          alignSelf: 'stretch',
        }}
      >
        {header}
      </View>
    );
  }

  return (
    <Surface
      elevation="raised"
      radius={radius.md}
      style={{ padding: spacing.s4, gap: spacing.s4, alignSelf: 'stretch' }}
    >
      {header}
      {children}
      {actions.length > 0 ? (
        // Wraps, because a failed app update offers three actions.
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.s3 }}>
          {actions.map((action) => (
            <Button
              key={action.label}
              label={action.label}
              variant={action.primary ? 'primary' : 'ghost'}
              muted={action.muted}
              size="sm"
              onPress={action.onPress}
            />
          ))}
        </View>
      ) : null}
    </Surface>
  );
}
