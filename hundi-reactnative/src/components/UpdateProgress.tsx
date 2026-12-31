// src/components/UpdateProgress.tsx
// Download progress for an app update: the shared ProgressBar with a "12.3 of 57.5 MB" caption.
// Used by UpdateCard (Notification Center) and UpdateRow (Settings), so both show a running download the same way.

import { Text, View } from 'react-native';

import { spacing, typography, useTheme } from '@/theme';

import { ProgressBar } from './ProgressBar';

type UpdateProgressProps = {
  /** Completion 0–1. */
  value: number;
  label: string;
};

export function UpdateProgress({ value, label }: UpdateProgressProps) {
  const theme = useTheme();
  return (
    <View style={{ gap: spacing.s2, alignSelf: 'stretch' }}>
      <ProgressBar value={value} />
      <Text style={[typography.caption, { color: theme.textSecondary }]}>{label}</Text>
    </View>
  );
}
