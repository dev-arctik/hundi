// src/components/DayOfMonthPicker.tsx
// Day-of-month picker — a NEW calendar variant: a 1–31 grid with NO month/year
// navigation, single tap selects a day and commits. Returns a day-of-month
// (1–31), used wherever a recurring/payday day is chosen (Manage Recurrings'
// "REPEATS ON", onboarding salary day). Reuses the kit's date-cell visual
// language (the .pen z5srPE date-cell-default / jooqm date-cell-today / joMBc
// date-cell-selected): selected = indigo gradient pill + accent glow + white
// digit; the current real day-of-month is accent-tinted (the "today" cue);
// others are textPrimary. 7 columns × 5 rows (1–7 … 29–31), gaps from the kit.
//
// NOTE for design sync: this variant is NOT yet in design/hundi_design.pen —
// add a "calendar-day-of-month" kit section via pencil-uikit-builder so the .pen
// mirrors it. (Agents never edit the .pen directly.)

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

import { Overlay } from './Overlay';
import { useModalEntrance } from './useModalEntrance';

const MAX_WIDTH = 320; // matches CalendarModal's card cap
const SCREEN_GUTTER = spacing.s5;
const CELL_HEIGHT = 36; // .pen / M3 day-cell metrics
const GRID_GAP = 4;
const COLS = 7;

// 1–31 laid out in rows of 7 (last row is 29–31).
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
function buildRows(): number[][] {
  const rows: number[][] = [];
  for (let i = 0; i < DAYS.length; i += COLS) rows.push(DAYS.slice(i, i + COLS));
  return rows;
}

type DayOfMonthPickerProps = {
  visible: boolean;
  onClose: () => void;
  /** Currently selected day-of-month (1–31). */
  value: number;
  /** Fired with the tapped day; the picker commits on tap (no separate OK). */
  onSelect: (day: number) => void;
};

export function DayOfMonthPicker({ visible, onClose, value, onSelect }: DayOfMonthPickerProps) {
  const theme = useTheme();
  const shadows = useShadows();
  const { width } = useWindowDimensions();

  // Center scale+fade entrance (shared with CalendarModal / Dialog).
  const cardAnim = useModalEntrance(visible);

  const cardWidth = Math.min(width - SCREEN_GUTTER * 2, MAX_WIDTH);
  // The real current day-of-month is the "today" cue (accent-tinted digit).
  const todayDom = new Date().getDate();
  const rows = buildRows();

  const pick = (day: number) => {
    onSelect(day);
    onClose();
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
        {/* Header — label over the staged "Monthly · Nth" headline (accent). */}
        <View style={{ paddingTop: spacing.s5, paddingHorizontal: spacing.s5, paddingBottom: spacing.s4, gap: 2 }}>
          <Text style={[typography.caption, { color: theme.textSecondary, letterSpacing: 1 }]}>REPEATS ON</Text>
          <Text style={[typography.h3, { color: theme.accent }]}>Every month</Text>
        </View>

        <View style={{ height: 1, backgroundColor: theme.border }} />

        {/* Body — the 1–31 grid, 7 columns, single-tap select. */}
        <View style={{ padding: spacing.s4, gap: GRID_GAP }}>
          {rows.map((row, r) => (
            <View key={r} style={{ flexDirection: 'row', gap: GRID_GAP }}>
              {row.map((day) => {
                const isSelected = day === value;
                const isToday = day === todayDom;

                // Selected — indigo gradient pill with the accent glow (joMBc).
                if (isSelected) {
                  return (
                    <LinearGradient
                      key={day}
                      colors={brandGradients.indigo}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{
                        flex: 1,
                        height: CELL_HEIGHT,
                        borderRadius: radius.pill,
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: [...shadows.raisedXs, ...accentGlow],
                      }}
                    >
                      <Pressable onPress={() => pick(day)} style={{ flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={[typography.caption, { color: white, fontFamily: typography.label.fontFamily }]}>
                          {day}
                        </Text>
                      </Pressable>
                    </LinearGradient>
                  );
                }

                return (
                  <Pressable
                    key={day}
                    onPress={() => pick(day)}
                    style={({ pressed }) => ({
                      flex: 1,
                      height: CELL_HEIGHT,
                      borderRadius: radius.pill,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: pressed ? theme.focusRing : undefined,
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
                      {day}
                    </Text>
                  </Pressable>
                );
              })}
              {/* Pad the short last row so cells keep their column width. */}
              {row.length < COLS
                ? Array.from({ length: COLS - row.length }).map((_, i) => (
                    <View key={`pad-${i}`} style={{ flex: 1, height: CELL_HEIGHT }} />
                  ))
                : null}
            </View>
          ))}
        </View>

        {/* No footer — tap-to-select commits and closes; scrim tap / hardware
            back dismiss without changing, so a Cancel button added nothing. */}
      </Animated.View>
    </Overlay>
  );
}
