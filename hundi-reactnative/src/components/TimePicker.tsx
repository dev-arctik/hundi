// src/components/TimePicker.tsx
// Quiet-hours time picker — a centred neumorphic modal that edits BOTH the start
// and end of a window in one pass (Settings → Notifications → "Silence overnight").
// No native dep: hour / minute / AM-PM are adjusted with ▲/▼ steppers, each value
// sitting in a real inset well (kit field language). Values are 'HH:MM' 24h
// strings in/out; minutes step in 5s. Entrance mirrors DayOfMonthPicker / Dialog.
// An optional `validate` keeps Save tappable but refuses a bad window with a red line above the footer.

import { useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { radius, spacing, typography, useTheme } from '@/theme';

import { Button } from './Button';
import { Divider } from './Divider';
import { IconButton } from './IconButton';
import { Overlay } from './Overlay';
import { Surface } from './Surface';
import { useModalEntrance } from './useModalEntrance';

const MAX_WIDTH = 340;
const SCREEN_GUTTER = spacing.s5;
const MINUTE_STEP = 5; // minutes adjust in 5-minute increments

// ── 'HH:MM' helpers ──────────────────────────────────────────────────────────
const pad2 = (n: number) => String(n).padStart(2, '0');

function parseHHMM(value: string): { h: number; m: number } {
  const [h, m] = value.split(':').map(Number);
  return { h: Number.isFinite(h) ? h : 0, m: Number.isFinite(m) ? m : 0 };
}
const toHHMM = (h: number, m: number) => `${pad2(h)}:${pad2(m)}`;

// 24h hour → 12h display + meridiem.
function to12h(h24: number): { h12: number; meridiem: 'AM' | 'PM' } {
  const meridiem = h24 < 12 ? 'AM' : 'PM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { h12, meridiem };
}

type TimePickerProps = {
  visible: boolean;
  onClose: () => void;
  /** Window start, 'HH:MM' 24h. */
  startValue: string;
  /** Window end, 'HH:MM' 24h. */
  endValue: string;
  /** Fired on Save with both values as 'HH:MM' strings. */
  onSave: (start: string, end: string) => void;
  /** Checked on Save: a message keeps the modal open and shows it, null lets the save through. */
  validate?: (start: string, end: string) => string | null;
};

export function TimePicker({ visible, onClose, startValue, endValue, onSave, validate }: TimePickerProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();

  // Local editable copies — (re)seeded from props each time the modal opens, so
  // Cancel discards and Save commits.
  const [start, setStart] = useState(() => parseHHMM(startValue));
  const [end, setEnd] = useState(() => parseHHMM(endValue));
  // The refused-save message; cleared by any adjustment so it never describes a window that's no longer shown.
  const [error, setError] = useState<string | null>(null);
  // Reseed while rendering (React's "adjust state when a prop changes" pattern) rather than in an effect, so the reopened modal never paints one frame of the previous edit.
  const [seededFrom, setSeededFrom] = useState({ visible, startValue, endValue });
  if (seededFrom.visible !== visible || seededFrom.startValue !== startValue || seededFrom.endValue !== endValue) {
    setSeededFrom({ visible, startValue, endValue });
    if (visible) {
      setStart(parseHHMM(startValue));
      setEnd(parseHHMM(endValue));
      setError(null);
    }
  }
  const editStart = (next: { h: number; m: number }) => {
    setStart(next);
    setError(null);
  };
  const editEnd = (next: { h: number; m: number }) => {
    setEnd(next);
    setError(null);
  };

  // Centre scale + fade entrance (shared with DayOfMonthPicker and the other modals).
  const cardAnim = useModalEntrance(visible);

  const cardWidth = Math.min(width - SCREEN_GUTTER * 2, MAX_WIDTH);

  // ── adjusters (wrap around) ──────────────────────────────────────────────
  const stepHour = (t: { h: number; m: number }, delta: number) => ({ ...t, h: (t.h + delta + 24) % 24 });
  const stepMinute = (t: { h: number; m: number }, delta: number) => ({
    ...t,
    m: (t.m + delta * MINUTE_STEP + 60) % 60,
  });
  const toggleMeridiem = (t: { h: number; m: number }) => ({ ...t, h: (t.h + 12) % 24 });

  // One ▲ / value-well / ▼ column. `display` is the string shown in the well.
  const stepColumn = (display: string, onUp: () => void, onDown: () => void, minWidth: number) => (
    <View style={{ alignItems: 'center', gap: spacing.s2 }}>
      <IconButton name="expand_less" size="sm" onPress={onUp} />
      <Surface
        elevation="insetSm"
        radius={radius.sm}
        style={{ minWidth, paddingVertical: spacing.s2, paddingHorizontal: spacing.s3, alignItems: 'center' }}
      >
        <Text style={[typography.h2, { color: theme.textPrimary }]}>{display}</Text>
      </Surface>
      <IconButton name="expand_more" size="sm" onPress={onDown} />
    </View>
  );

  // A labelled time row: hour : minute  AM/PM, all stepper-driven.
  const timeRow = (
    label: string,
    value: { h: number; m: number },
    set: (next: { h: number; m: number }) => void,
  ) => {
    const { h12, meridiem } = to12h(value.h);
    return (
      <View style={{ gap: spacing.s3, alignItems: 'center' }}>
        <Text style={[typography.overline, { color: theme.textSecondary }]}>{label}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s2 }}>
          {stepColumn(pad2(h12), () => set(stepHour(value, 1)), () => set(stepHour(value, -1)), 56)}
          <Text style={[typography.h2, { color: theme.textMuted }]}>:</Text>
          {stepColumn(pad2(value.m), () => set(stepMinute(value, 1)), () => set(stepMinute(value, -1)), 56)}
          {stepColumn(meridiem, () => set(toggleMeridiem(value)), () => set(toggleMeridiem(value)), 60)}
        </View>
      </View>
    );
  };

  return (
    <Overlay visible={visible} onClose={onClose} justify="center">
      <Animated.View
        style={[
          {
            width: cardWidth,
            backgroundColor: theme.background,
            borderRadius: radius.lg,
            // No card shadow — scrim provides the separation (matches CalendarModal).
            overflow: 'hidden',
          },
          cardAnim,
        ]}
      >
        {/* Header */}
        <View style={{ paddingTop: spacing.s5, paddingHorizontal: spacing.s5, paddingBottom: spacing.s4, gap: 2 }}>
          <Text style={[typography.caption, { color: theme.textSecondary, letterSpacing: 1 }]}>QUIET HOURS</Text>
          <Text style={[typography.h3, { color: theme.accent }]}>Silence window</Text>
        </View>

        <View style={{ height: 1, backgroundColor: theme.border }} />

        {/* Body — start over end, divider between. */}
        <View style={{ padding: spacing.s5, gap: spacing.s5 }}>
          {timeRow('START', start, editStart)}
          <Divider inset="middle" />
          {timeRow('END', end, editEnd)}
          {error ? (
            <Text style={[typography.caption, { color: theme.red, textAlign: 'center' }]}>{error}</Text>
          ) : null}
        </View>

        {/* Footer — Cancel (muted ghost) + Save (primary). */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.s2, padding: spacing.s4 }}>
          <Button label="Cancel" variant="ghost" muted size="sm" onPress={onClose} />
          <Button
            label="Save"
            variant="primary"
            size="sm"
            onPress={() => {
              const startHHMM = toHHMM(start.h, start.m);
              const endHHMM = toHHMM(end.h, end.m);
              const problem = validate?.(startHHMM, endHHMM) ?? null;
              if (problem) {
                setError(problem);
                return;
              }
              onSave(startHHMM, endHHMM);
              onClose();
            }}
          />
        </View>
      </Animated.View>
    </Overlay>
  );
}
