// src/components/CalendarModal.tsx
// Modal date picker — the RN counterpart of design/hundi_design.pen §14
// (calendar-modal V9BGSj, built from the date-cell refs lgw5s / z5srPE / jooqm /
// joMBc and the weekday label P1v64w). Follows the Material 3 modal date-picker
// anatomy (headline header → month header with pagination → weekday row → 6-row
// day grid of 36px cells with 4px gaps → Cancel/OK footer) re-skinned with
// Hundi's neumorphic tokens. Selection is staged locally and committed on OK,
// so Cancel / scrim-dismiss leaves the caller's value untouched.

import { useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated from 'react-native-reanimated';

import {
  accentGlow,
  brandGradients,
  radius,
  spacing,
  typography,
  useShadows,
  useTheme,
  white,
} from '@/theme';

import { Button } from './Button';
import { IconButton } from './IconButton';
import { Overlay } from './Overlay';
import { useModalEntrance } from './useModalEntrance';

// The .pen card caps at 320; gutters keep it off the edges on narrow phones.
const MAX_WIDTH = 320;
const SCREEN_GUTTER = spacing.s5;
// Day-cell metrics from the .pen / M3 spec: 36px touch row, 4px gaps.
const CELL_HEIGHT = 36;
const GRID_GAP = 4;

// Weeks start Sunday, matching the .pen weekday row "S M T W T F S".
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
type CalendarModalProps = {
  visible: boolean;
  onClose: () => void;
  /** The committed date — pre-selected (and staged) when the modal opens. */
  value: Date;
  /** Fired with the staged date when the user taps OK. */
  onConfirm: (date: Date) => void;
};

// One grid slot: the day-of-month plus whether it belongs to the visible month
// (adjacent-month days render muted and inert, per the .pen lgw5s cells).
type DayCell = { date: Date; inMonth: boolean };

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

// Build the fixed 6×7 grid for a month — leading/trailing cells come from the
// adjacent months so the grid height never jumps between months.
function buildGrid(year: number, month: number): DayCell[][] {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay()); // back up to Sunday
  const rows: DayCell[][] = [];
  for (let r = 0; r < 6; r++) {
    const row: DayCell[] = [];
    for (let c = 0; c < 7; c++) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + r * 7 + c);
      row.push({ date, inMonth: date.getMonth() === month });
    }
    rows.push(row);
  }
  return rows;
}

export function CalendarModal({ visible, onClose, value, onConfirm }: CalendarModalProps) {
  const theme = useTheme();
  const shadows = useShadows();
  const { width } = useWindowDimensions();

  // Staged selection + visible month. Re-seeded from `value` each time the
  // modal opens (tracked via `seededFor`), so edits while open don't snap back.
  const [pending, setPending] = useState<Date>(startOfDay(value));
  const [visibleYM, setVisibleYM] = useState({ year: value.getFullYear(), month: value.getMonth() });
  const [seededFor, setSeededFor] = useState<number | null>(null);

  if (visible && seededFor !== value.getTime()) {
    setSeededFor(value.getTime());
    setPending(startOfDay(value));
    setVisibleYM({ year: value.getFullYear(), month: value.getMonth() });
  }
  if (!visible && seededFor !== null) setSeededFor(null);

  // Center scale+fade entrance (shared with Dialog and the other modals).
  const cardAnim = useModalEntrance(visible);

  const cardWidth = Math.min(width - SCREEN_GUTTER * 2, MAX_WIDTH);
  const today = startOfDay(new Date());
  const grid = buildGrid(visibleYM.year, visibleYM.month);

  const shiftMonth = (delta: number) =>
    setVisibleYM(({ year, month }) => {
      const d = new Date(year, month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  return (
    <Overlay visible={visible} onClose={onClose} justify="center">
      <Animated.View
        style={[
          {
            width: cardWidth,
            backgroundColor: theme.background, // $bg-light — carved card feel
            borderRadius: radius.lg,
            // No card shadow — the scrim already lifts the modal off the page;
            // the neumorphic halo read as a weird glow (user call, 2026-07-02).
            overflow: 'hidden',
          },
          cardAnim,
        ]}
      >
        {/* Body — month header + weekday row + 6-row day grid. (The .pen's
            year/headline header was dropped — non-interactive, added nothing
            the selected grid cell doesn't already show.) */}
        <View style={{ padding: spacing.s4, gap: spacing.s4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={[typography.h4, { color: theme.textPrimary }]}>
              {MONTHS[visibleYM.month]} {visibleYM.year}
            </Text>
            {/* Month pagination — 36px raised pills (the .pen chev buttons). */}
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <IconButton name="chevron_left" size="xs" onPress={() => shiftMonth(-1)} />
              <IconButton name="chevron_right" size="xs" onPress={() => shiftMonth(1)} />
            </View>
          </View>

          <View style={{ gap: GRID_GAP }}>
            {/* Weekday labels — 24px row, muted micro caps. */}
            <View style={{ flexDirection: 'row', gap: GRID_GAP }}>
              {WEEKDAYS.map((w, i) => (
                <View key={`${w}-${i}`} style={{ flex: 1, height: 24, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={[typography.micro, { color: theme.textSecondary, letterSpacing: 1 }]}>{w}</Text>
                </View>
              ))}
            </View>

            {grid.map((row, r) => (
              <View key={r} style={{ flexDirection: 'row', gap: GRID_GAP }}>
                {row.map((cell) => {
                  const isSelected = cell.inMonth && sameDay(cell.date, pending);
                  const isToday = cell.inMonth && sameDay(cell.date, today);

                  // Selected — indigo gradient pill with the accent glow (joMBc).
                  if (isSelected) {
                    return (
                      <LinearGradient
                        key={cell.date.getTime()}
                        colors={brandGradients.indigo}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }} // .pen rotation 135° — diagonal fill
                        style={{
                          flex: 1,
                          height: CELL_HEIGHT,
                          borderRadius: radius.pill,
                          alignItems: 'center',
                          justifyContent: 'center',
                          boxShadow: [...shadows.raisedXs, ...accentGlow],
                        }}
                      >
                        <Text
                          style={[
                            typography.caption,
                            { color: white, fontFamily: typography.label.fontFamily },
                          ]}
                        >
                          {cell.date.getDate()}
                        </Text>
                      </LinearGradient>
                    );
                  }

                  // Adjacent-month days render muted and inert (lgw5s).
                  return (
                    <Pressable
                      key={cell.date.getTime()}
                      disabled={!cell.inMonth}
                      onPress={() => setPending(startOfDay(cell.date))}
                      style={({ pressed }) => ({
                        flex: 1,
                        height: CELL_HEIGHT,
                        borderRadius: radius.pill,
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: cell.inMonth ? 1 : 0.4,
                        backgroundColor: pressed && cell.inMonth ? theme.focusRing : undefined,
                      })}
                    >
                      <Text
                        style={[
                          typography.caption,
                          isToday
                            ? { color: theme.accent, fontFamily: typography.label.fontFamily }
                            : { color: theme.textPrimary },
                        ]}
                      >
                        {cell.date.getDate()}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>

        {/* Footer — muted-ghost Cancel + accent OK, right-aligned. The commit
            action carries the accent; Cancel stays quiet (diverges from the
            .pen footer, which had ghost Cancel + secondary OK). */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: spacing.s2,
            padding: spacing.s4,
          }}
        >
          <Button label="Cancel" variant="ghost" muted size="sm" onPress={onClose} />
          <Button label="OK" variant="primary" size="sm" onPress={() => onConfirm(pending)} />
        </View>
      </Animated.View>
    </Overlay>
  );
}
