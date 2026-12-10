// src/components/DayOfMonthField.tsx
// Day-of-month form field — the RN counterpart of the .pen date-input-field
// (cx8NX) in its "REPEATS ON" usage (recurring edit screens se1D6/rN4Zb/gbwC9):
// a labeled inset pill showing "Monthly · 25th" with a raised 36px event_repeat
// button at the trailing edge. Tapping anywhere opens the shared
// <DayOfMonthPicker> (1–31 grid, no month nav). The field owns the picker so
// callers only wire value (1–31) / onChange. Mirrors DateField's structure.

import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ordinal } from '@/core/date';
import { radius, spacing, typography, useShadows, useTheme } from '@/theme';

import { DayOfMonthPicker } from './DayOfMonthPicker';
import { Icon } from './Icon';
import { Surface } from './Surface';

// Field metrics from the .pen cx8NX: 48px pill, [12, 20] padding, 36px trail btn.
const FIELD_HEIGHT = 48;
const FIELD_PAD_H = 20; // one-off .pen value (between s4 and s5)
const TRAIL_DIAMETER = 36;

type DayOfMonthFieldProps = {
  /** Uppercase field label above the pill (default "REPEATS ON"). */
  label?: string;
  /** Selected day-of-month (1–31). */
  value: number;
  /** Fired when the user picks a day. */
  onChange: (day: number) => void;
  disabled?: boolean;
};

export function DayOfMonthField({ label = 'REPEATS ON', value, onChange, disabled = false }: DayOfMonthFieldProps) {
  const theme = useTheme();
  const shadows = useShadows();
  const [open, setOpen] = useState(false);

  return (
    <View style={{ gap: 6, alignSelf: 'stretch', opacity: disabled ? 0.4 : 1 }}>
      {label ? (
        <Text
          style={[
            typography.caption,
            { color: theme.textSecondary, letterSpacing: 1, fontFamily: typography.label.fontFamily },
          ]}
        >
          {label}
        </Text>
      ) : null}

      <Pressable onPress={() => setOpen(true)} disabled={disabled}>
        {({ pressed }) => (
          <Surface
            elevation="insetMd"
            radius={radius.pill}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.s2,
              height: FIELD_HEIGHT,
              paddingHorizontal: FIELD_PAD_H,
            }}
          >
            <Text style={[typography.body, { flex: 1, color: theme.textPrimary }]}>
              {`Monthly · ${ordinal(value)}`}
            </Text>
            {/* Trailing repeat button — raised pill that presses inset. */}
            <View
              style={{
                width: TRAIL_DIAMETER,
                height: TRAIL_DIAMETER,
                borderRadius: radius.pill,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: theme.background,
                boxShadow: pressed && !disabled ? shadows.insetSm : shadows.raisedSm,
              }}
            >
              <Icon name="event_repeat" size={16} color={theme.textPrimary} />
            </View>
          </Surface>
        )}
      </Pressable>

      <DayOfMonthPicker
        visible={open}
        onClose={() => setOpen(false)}
        value={value}
        onSelect={onChange}
      />
    </View>
  );
}
