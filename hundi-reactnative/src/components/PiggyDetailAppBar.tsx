// src/components/PiggyDetailAppBar.tsx
// Raised pill app bar for the Piggy Bank detail screens (design/hundi_design.pen
// nodes C4gGYG on grXNu/Izpyz and on the archived frame TGvoR). A neumorphic
// raised pill — back IconButton · centered title · optional edit / delete
// IconButtons on the right. Edit/delete are optional so the read-only Archived
// screen reuses this same bar with just a back button (omitting both actions).
// Extracted from the active Piggy Detail screen, which previously inlined it.

import { Text } from 'react-native';

import { radius, spacing, typography, useTheme } from '@/theme';

import { IconButton } from './IconButton';
import { Surface } from './Surface';

type PiggyDetailAppBarProps = {
  /** Centered title (always "Piggy Bank" today). */
  title: string;
  onBack: () => void;
  /** Omit → no edit icon (read-only Archived screen). */
  onEdit?: () => void;
  /** Omit → no delete icon (read-only Archived screen). */
  onDelete?: () => void;
};

export function PiggyDetailAppBar({ title, onBack, onEdit, onDelete }: PiggyDetailAppBarProps) {
  const theme = useTheme();

  return (
    <Surface
      elevation="raised"
      radius={radius.pill}
      style={{
        height: 76,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.s3,
        paddingVertical: spacing.s4,
        paddingHorizontal: spacing.s5,
      }}
    >
      <IconButton name="arrow_back" variant="standard" size="md" onPress={onBack} />
      <Text style={[typography.h3, { flex: 1, color: theme.textPrimary, textAlign: 'center' }]}>
        {title}
      </Text>
      {/* Right-side actions render only when their handler is provided. */}
      {onEdit ? (
        <IconButton name="edit" variant="standard" size="md" onPress={onEdit} />
      ) : null}
      {onDelete ? (
        <IconButton name="delete" variant="standard" size="md" onPress={onDelete} />
      ) : null}
    </Surface>
  );
}
