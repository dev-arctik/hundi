// src/components/Stepper.tsx
// Shared step-progress indicator — the RN counterpart of design/hundi_design.pen
// §35 Stepper (node xjvAA, reusable row v1Ksm). Renders 3–4 numbered dots joined
// by connector lines, with a label under each. Each step derives its visual from
// its index vs `current`: completed (solid accent + check), current (accent
// gradient + number), or pending (a real Surface inset well + muted number).
// Tokens only.

import { LinearGradient } from 'expo-linear-gradient';
import { Text, View } from 'react-native';

import { brandGradients, radius, spacing, typography, useTheme } from '@/theme';

import { Icon } from './Icon';
import { Surface } from './Surface';

const DOT_SIZE = 28; // .pen dot is 28×28, fully rounded
const LINE_HEIGHT = 2; // .pen connector is a 2px bar
// Labels sit in a box wider than the dot, centred under it; inheriting the 28px dot column clipped "Salary" to "Sal…".
// 64 fits every label used ("Profile", "Salary") and stays narrower than the dot-to-dot spacing even on a 320dp phone.
const LABEL_WIDTH = spacing.s8;

type StepperProps = {
  /** Step labels, top-to-bottom in display order. Length is the step count. */
  steps: readonly string[];
  /** Index of the active step (0-based). Earlier steps render as completed. */
  current: number;
};

// One numbered dot. Completed → solid accent + check; current → accent gradient
// + number; pending → inset well + muted number.
function Dot({ index, completed, current }: { index: number; completed: boolean; current: boolean }) {
  const theme = useTheme();

  const base = {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: radius.pill,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };

  if (current) {
    return (
      <LinearGradient
        colors={brandGradients.indigo}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={base}
      >
        <Text style={[typography.meta, { color: '#FFFFFF' }]}>{index + 1}</Text>
      </LinearGradient>
    );
  }

  if (completed) {
    return (
      <View style={[base, { backgroundColor: theme.accent }]}>
        <Icon name="check" size={14} color="#FFFFFF" />
      </View>
    );
  }

  // Pending — a REAL neumorphic INSET well (carved into the stepper's surrounding
  // bg via Surface's useSurfaceColor) with a muted number. At 28px the inner shadow
  // + tonal recess read clearly, so we use elevation="insetSm" rather than the flat
  // insetFill fallback (that's only for ≤20px tiles where a real inset won't read).
  return (
    <Surface elevation="insetSm" radius={radius.pill} style={base}>
      <Text style={[typography.meta, { color: theme.textSecondary }]}>{index + 1}</Text>
    </Surface>
  );
}

export function Stepper({ steps, current }: StepperProps) {
  const theme = useTheme();

  const row: React.ReactNode[] = [];
  steps.forEach((label, i) => {
    // Interleave a fill connector before every dot except the first. The line
    // after a completed step reads as accent; otherwise muted (secondary @ 20%).
    // The wrap is exactly DOT_SIZE tall and centers the 2px line, so the line
    // sits on the dot centres (mirrors the .pen line-wrap: height 28, pad [13,0]).
    if (i > 0) {
      const prevCompleted = i - 1 < current;
      row.push(
        <View key={`line-${i}`} style={{ flex: 1, height: DOT_SIZE, justifyContent: 'center' }}>
          <View
            style={{
              height: LINE_HEIGHT,
              borderRadius: LINE_HEIGHT / 2,
              backgroundColor: prevCompleted ? theme.accent : theme.textSecondary + '33',
            }}
          />
        </View>,
      );
    }

    const isCurrent = i === current;
    row.push(
      // Dot + label column. The label is absolutely positioned below the dot so
      // the column's own height stays DOT_SIZE — keeping the dot vertically
      // aligned with the connector line (which is also DOT_SIZE tall). Otherwise
      // the label would stretch the column and push the dot above the line.
      <View key={`dot-${i}`} style={{ alignItems: 'center', height: DOT_SIZE }}>
        <Dot index={i} completed={i < current} current={isCurrent} />
        <Text
          style={[
            typography.micro,
            {
              position: 'absolute',
              top: DOT_SIZE + spacing.s1,
              width: LABEL_WIDTH,
              left: (DOT_SIZE - LABEL_WIDTH) / 2,
              textAlign: 'center',
              color: isCurrent ? theme.textPrimary : theme.textSecondary,
              // Current label is emphasised (bold), matching the .pen.
              fontFamily: isCurrent ? typography.overline.fontFamily : typography.micro.fontFamily,
            },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      </View>,
    );
  });

  // Row aligns dots + lines along a shared top edge (both DOT_SIZE tall, so their
  // centres line up). Extra bottom space reserves room for the absolute labels.
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.s2,
        alignSelf: 'stretch',
        paddingBottom: spacing.s4,
      }}
    >
      {row}
    </View>
  );
}
