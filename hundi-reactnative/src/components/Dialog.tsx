// src/components/Dialog.tsx
// The Dialog family — center-anchored modal cards over the shared <Overlay>.
//   Dialog          → the 5 center variants (basic / icon-led / basic-divider /
//                     confirm-delete / confirm-split), all one parametrized shell.
//   FullScreenDialog→ a near-full-height card with an app-bar (close · title ·
//                     Save) over a scrolling form body.
// Both reuse the shared Button (ghost/primary/danger), Icon, and the <Overlay>
// scrim/back/safe-area shell. The card chrome mirrors design/hundi_design.pen
// dialog refs if22z / QEVt8 / VqgOW / rDio8 / Z3LefD / UC6nI: raised neumorphic
// surface (raisedXl dual shadow, blur 28 / offset ±12), radius.lg, bg fill,
// padding s6, width capped 360. Entrance is a center scale+fade (Reanimated,
// motion tokens, respects reduce-motion) — NOT a slide.

import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { radius, spacing, typography, useTheme } from '@/theme';

import { Button, ButtonVariant } from './Button';
import { Icon } from './Icon';
import { Overlay } from './Overlay';
import { useModalEntrance } from './useModalEntrance';

// Widest the card grows before it stops stretching and centers (matches the
// .pen's 360 cap). Side gutters keep the card off the screen edges on phones.
const MAX_WIDTH = 360;
const SCREEN_GUTTER = spacing.s5;

// A dialog action button. `variant` maps to the shared Button's variants:
// ghost → btn-ghost, primary → btn-primary, danger → btn-danger.
// A ghost next to a primary/danger action renders muted (textSecondary) automatically.
export type DialogAction = {
  label: string;
  onPress: () => void;
  variant?: 'ghost' | 'primary' | 'danger';
};

type DialogProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  body?: string;
  /** Icon-led: a Material Symbols glyph centered above the title (accent, 24px).
      Setting this auto-centers the dialog. */
  icon?: string;
  /** Center the icon/title/body. Auto-true when `icon` is set. */
  centered?: boolean;
  /** 1px divider above the actions row (the .pen basic-divider variant). */
  divider?: boolean;
  /** 1–2 buttons, right-aligned. */
  actions: DialogAction[];
  /** Custom content between body and actions (e.g. confirm-split radio rows). */
  children?: React.ReactNode;
};

export function Dialog({
  visible,
  onClose,
  title,
  body,
  icon,
  centered,
  divider,
  actions,
  children,
}: DialogProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();

  const isCentered = centered ?? Boolean(icon);
  // True when some action is primary/danger, which demotes any ghost sibling to muted.
  const hasEmphasisAction = actions.some((a) => (a.variant ?? 'ghost') !== 'ghost');

  // Center scale+fade entrance (shared with the other modal cards).
  const cardAnim = useModalEntrance(visible);

  // Card width: capped at 360, but shrinks to fit narrow phones (minus gutters).
  const cardWidth = Math.min(width - SCREEN_GUTTER * 2, MAX_WIDTH);

  return (
    <Overlay visible={visible} onClose={onClose} justify="center">
      <Animated.View
        style={[
          {
            width: cardWidth,
            backgroundColor: theme.background, // $bg-light — carved-out card feel
            borderRadius: radius.lg,
            // No card shadow — scrim provides the separation (matches CalendarModal).
            padding: spacing.s6,
          },
          cardAnim,
        ]}
      >
        {/* Icon-led: accent glyph centered above the title. */}
        {icon ? (
          <View style={{ alignItems: 'center', marginBottom: spacing.s3 }}>
            <Icon name={icon} size={24} color={theme.accent} />
          </View>
        ) : null}

        <Text
          style={[typography.h3, { color: theme.textPrimary, textAlign: isCentered ? 'center' : 'left' }]}
        >
          {title}
        </Text>

        {body ? (
          <Text
            style={[
              typography.bodyLoose, // loose 1.5 line-height per the .pen $lh-loose
              {
                color: theme.textSecondary,
                textAlign: isCentered ? 'center' : 'left',
                marginTop: spacing.s2,
              },
            ]}
          >
            {body}
          </Text>
        ) : null}

        {/* Custom content (e.g. confirm-split radio rows). */}
        {children ? <View style={{ marginTop: spacing.s3 }}>{children}</View> : null}

        {/* Optional hairline divider above the actions row. */}
        {divider ? (
          <View
            style={{
              height: 1,
              backgroundColor: theme.dividerStrong,
              marginTop: spacing.s5,
            }}
          />
        ) : null}

        {/* Actions — right-aligned, gap s3. */}
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'flex-end',
            alignItems: 'center',
            gap: spacing.s3,
            marginTop: divider ? spacing.s4 : spacing.s5,
          }}
        >
          {actions.map((action) => {
            const variant = (action.variant ?? 'ghost') as ButtonVariant;
            return (
              <Button
                key={action.label}
                label={action.label}
                onPress={action.onPress}
                variant={variant}
                // A ghost beside a primary/danger action is the de-emphasized Cancel, so it reads muted rather than a second accent.
                muted={variant === 'ghost' && hasEmphasisAction}
                size="md"
              />
            );
          })}
        </View>
      </Animated.View>
    </Overlay>
  );
}

type FullScreenDialogProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  onSave: () => void;
  /** Label for the right-side primary action. Defaults to "Save". */
  saveLabel?: string;
  /** Form fields / body content (scrolls). */
  children: React.ReactNode;
};

// Near-full-height card: app-bar (close × · centered title · primary Save) over
// a scrolling body. Mirrors the .pen UC6nI ref. Uses the same center fade-in
// and raisedXl shadow as Dialog.
export function FullScreenDialog({
  visible,
  onClose,
  title,
  onSave,
  saveLabel = 'Save',
  children,
}: FullScreenDialogProps) {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();

  const cardAnim = useModalEntrance(visible);

  // Card fills most of the screen but stays off the edges; capped width centers
  // it on wide screens.
  const cardWidth = Math.min(width - SCREEN_GUTTER * 2, MAX_WIDTH);
  const cardHeight = height * 0.86;

  return (
    <Overlay visible={visible} onClose={onClose} justify="center">
      <Animated.View
        style={[
          {
            width: cardWidth,
            height: cardHeight,
            backgroundColor: theme.background,
            borderRadius: radius.lg,
            // No card shadow — scrim provides the separation (matches CalendarModal).
            overflow: 'hidden', // clip — the .pen card sets clip:true
          },
          cardAnim,
        ]}
      >
        {/* App bar: close icon left · centered title · primary Save right. */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.s2,
            padding: spacing.s3,
          }}
        >
          {/* Bare tappable close glyph — wrap Icon in a Pressable for the dim. */}
          <Pressable onPress={onClose} hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.55 : 1 })}>
            <Icon name="close" size={24} color={theme.textPrimary} />
          </Pressable>
          <Text
            style={[
              typography.h3,
              { flex: 1, color: theme.textPrimary, textAlign: 'center' },
            ]}
          >
            {title}
          </Text>
          <Button label={saveLabel} onPress={onSave} variant="primary" size="md" />
        </View>

        {/* Body — scrolling form fields, padding s5 / gap s4. */}
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: spacing.s5, gap: spacing.s4 }}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </Animated.View>
    </Overlay>
  );
}
