// src/components/DateField.tsx
// Date form field — the RN counterpart of design/hundi_design.pen §14
// (date-input-field cx8NX): a labeled inset pill showing the picked date as
// "DD / MM / YYYY" with a raised 36px calendar button at the trailing edge.
// Tapping anywhere on the field opens the shared <CalendarModal>; the field
// owns the modal so callers only wire value/onChange.

import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { radius, spacing, typography, useShadows, useTheme } from '@/theme';

import { CalendarModal } from './CalendarModal';
import { Icon } from './Icon';
import { Surface } from './Surface';

// Field metrics from the .pen: 48px pill, [12, 20] padding, 36px trail button.
const FIELD_HEIGHT = 48;
const FIELD_PAD_H = 20; // one-off .pen value (between s4 and s5)
const TRAIL_DIAMETER = 36;

type DateFieldProps = {
  /** Uppercase field label above the pill (e.g. "DATE RECEIVED"). */
  label?: string;
  /** The committed date. */
  value: Date;
  /** Fired when the user confirms a date in the calendar. */
  onChange: (date: Date) => void;
  disabled?: boolean;
};

// "24 / 05 / 2026" — the .pen fieldValue format.
function formatField(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd} / ${mm} / ${d.getFullYear()}`;
}

export function DateField({ label, value, onChange, disabled = false }: DateFieldProps) {
  const theme = useTheme();
  const shadows = useShadows();
  const [open, setOpen] = useState(false);

  return (
    <View style={{ gap: 6, alignSelf: 'stretch', opacity: disabled ? 0.4 : 1 }}>
      {label ? (
        // Same label treatment as TextField so mixed forms read as one family.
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
              {formatField(value)}
            </Text>
            {/* Trailing calendar button — raised pill that presses inset. */}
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
              <Icon name="calendar_month" size={16} color={theme.textPrimary} />
            </View>
          </Surface>
        )}
      </Pressable>

      <CalendarModal
        visible={open}
        onClose={() => setOpen(false)}
        value={value}
        onConfirm={(d) => {
          onChange(d);
          setOpen(false);
        }}
      />
    </View>
  );
}
