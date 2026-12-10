// src/components/DestinationAmountCard.tsx
// One Leftover-Redistribute destination (the .pen DneUi dest-* cards): a raised
// card with an inset icon tile, the destination name + current-balance line,
// and an editable ₹ amount field whose helper shows the live post-move balance.
// Reused for Savings, Investment, and one card per active piggy.

import { Text, View } from 'react-native';

import { radius, spacing, typography, useShadows, useTheme } from '@/theme';
import { getMoneyPrefix } from '@/util/money';
import { MONEY_KEYBOARD, formatMoneyInput } from '@/util/moneyInput';

import { Card } from './Card';
import { Icon } from './Icon';
import { TextField } from './TextField';

type DestinationAmountCardProps = {
  /** Material Symbols Rounded glyph for the inset tile. */
  icon: string;
  iconColor: string;
  /** Destination name — "To Savings" / piggy goal name. */
  name: string;
  /** Muted context line — e.g. "Current Balance ₹42,000". */
  subtitle: string;
  /** Indian-grouped rupee text the user types ("12,000"). */
  amountText: string;
  onChangeAmount: (text: string) => void;
  /** Live helper under the field — e.g. "New balance ₹46,000". */
  helper?: string;
};

export function DestinationAmountCard({
  icon,
  iconColor,
  name,
  subtitle,
  amountText,
  onChangeAmount,
  helper,
}: DestinationAmountCardProps) {
  const theme = useTheme();
  const shadows = useShadows();

  return (
    <Card variant="elevated" padding={spacing.s4} radius={radius.md}>
      <View style={{ gap: spacing.s3 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s3 }}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: radius.sm,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.background,
              boxShadow: shadows.insetSm,
            }}
          >
            <Icon name={icon} size={20} color={iconColor} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[typography.body, { color: theme.textPrimary, fontFamily: typography.label.fontFamily }]}>
              {name}
            </Text>
            <Text style={[typography.caption, { color: theme.textSecondary }]}>{subtitle}</Text>
          </View>
        </View>

        <TextField
          label="AMOUNT"
          prefix={getMoneyPrefix()}
          placeholder="0"
          value={amountText}
          // Format here (not per-parent) so every destination card shows live Indian commas + up to 2 decimals.
          // Parents parse the text to paise via parseMoneyInput.
          onChangeText={(text) => onChangeAmount(formatMoneyInput(text, amountText))}
          keyboardType={MONEY_KEYBOARD}
          helper={helper}
        />
      </View>
    </Card>
  );
}
