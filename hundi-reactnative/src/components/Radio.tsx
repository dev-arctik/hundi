// src/components/Radio.tsx
// Single-select radio row — the RN counterpart of the .pen radio-list rows
// (radio-selected IV3YT / radio-unselected L23G2u). ONE component, both states
// via the `selected` prop: an unselected control is an inset neumorphic ring;
// a selected control gains an accent ring + filled accent dot. The whole row
// (control + title + optional helper) is the tap target, with a press dim — no
// static tap target (see pressed-state rule). Used by the Piggy trigger picker
// and reusable wherever a radio group is needed (e.g. the Edit screen).

import { Pressable, Text, View } from 'react-native';

import { spacing, typography, useTheme } from '@/theme';

import { RadioControl } from './RadioControl';

type RadioProps = {
  /** Whether this option is the selected one in its group. */
  selected: boolean;
  onPress?: () => void;
  /** Primary row label. */
  title: string;
  /** Secondary line under the title (muted). */
  helper?: string;
  disabled?: boolean;
};

export function Radio({ selected, onPress, title, helper, disabled = false }: RadioProps) {
  const theme = useTheme();

  return (
    <Pressable onPress={onPress} disabled={disabled}>
      {({ pressed }) => {
        const active = pressed && !disabled;
        return (
          <View
            // collapsable={false}: the press-state opacity dim must not flip Fabric view flattening — a native re-parent that lands with a screen pop crashes the unmount (F-56).
            collapsable={false}
            style={{
              flexDirection: 'row',
              // Single-line rows (no helper) center the control with the title;
              // multi-line rows (with a helper) top-align so the control sits on the
              // title's first line, not floating in the middle of both lines.
              alignItems: helper ? 'flex-start' : 'center',
              gap: spacing.s3,
              opacity: disabled ? 0.4 : active ? 0.6 : 1,
            }}
          >
            {/* Control — the shared RadioControl. With a helper the row is top-aligned,
                so a small top margin drops the control onto the title's cap-height
                line; single-line rows are centered, so no nudge is needed. */}
            <View style={{ marginTop: helper ? 2 : 0 }}>
              <RadioControl selected={selected} />
            </View>

            {/* text-col — title (mtYN5) + optional helper (msd0v, $text-secondary). */}
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={[
                  typography.body,
                  { fontFamily: typography.label.fontFamily, color: theme.textPrimary },
                ]}
              >
                {title}
              </Text>
              {helper ? (
                <Text style={[typography.caption, { color: theme.textSecondary }]}>{helper}</Text>
              ) : null}
            </View>
          </View>
        );
      }}
    </Pressable>
  );
}
