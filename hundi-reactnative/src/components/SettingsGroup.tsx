// src/components/SettingsGroup.tsx
// Settings section primitive — mirrors the .pen Settings groups (kHapz group-*,
// uSPWu currency-card): an optional uppercase overline label (oEGUm, inset [0,8])
// above a raised neumorphic card (radius 20 / $r-md, padding 8, raised shadow)
// that stacks its row children with inset hairline dividers between them. Used by
// every Settings screen so the card chrome + label rhythm stay identical and
// token-driven. Children are typically <ListItem> rows; dividers are injected
// automatically between them (DqLm2 divider-inset).

import { Children, Fragment, ReactNode, isValidElement } from 'react';
import { Text, View } from 'react-native';

import { radius, spacing, typography, useTheme } from '@/theme';

import { Divider } from './Divider';
import { Surface } from './Surface';

type SettingsGroupProps = {
  /** Uppercase overline label above the card (e.g. "MONEY"). Omit for a bare card. */
  label?: string;
  /** Row children — dividers are inserted between consecutive rows automatically. */
  children: ReactNode;
};

export function SettingsGroup({ label, children }: SettingsGroupProps) {
  const theme = useTheme();

  // Filter to the actual rendered rows so the auto-divider count is correct.
  const rows = Children.toArray(children).filter(isValidElement);

  return (
    <View style={{ gap: spacing.s3, alignSelf: 'stretch' }}>
      {label ? (
        // label-wrap — overline inset [0,8] to align with the card's inner rows.
        <View style={{ paddingHorizontal: spacing.s2 }}>
          <Text
            style={[
              typography.overline,
              { color: theme.textSecondary, fontFamily: typography.overline.fontFamily },
            ]}
          >
            {label}
          </Text>
        </View>
      ) : null}

      <Surface elevation="raised" radius={radius.md} style={{ padding: spacing.s2, alignSelf: 'stretch' }}>
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 ? <Divider inset="left" /> : null}
            {row}
          </Fragment>
        ))}
      </Surface>
    </View>
  );
}
