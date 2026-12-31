// src/components/UpdateRow.tsx
// Settings' version of the app-update notice: a ListItem with the current step's action, plus download progress and the browser fallback underneath when they apply.
// Presentational, like UpdateCard: the copy and which actions apply come from describeUpdate (src/updates/updateState.ts).

import { View } from 'react-native';

import { spacing, useTheme } from '@/theme';
import type { UpdateView } from '@/updates/updateState';

import { Button } from './Button';
import { ListItem } from './ListItem';
import { UpdateProgress } from './UpdateProgress';

type UpdateRowProps = {
  view: UpdateView;
  /** Update, Install and Try again. */
  onStart: () => void;
  onCancel: () => void;
  onOpenInBrowser: () => void;
};

export function UpdateRow({ view, onStart, onCancel, onOpenInBrowser }: UpdateRowProps) {
  const theme = useTheme();
  const { tone, title, body, progress, action, offerBrowser } = view;
  return (
    <View style={{ alignSelf: 'stretch' }}>
      <ListItem
        icon="system_update"
        iconColor={tone === 'warn' ? theme.amber : theme.accent}
        headline={title}
        supporting={body}
        trailingNode={
          action ? (
            <Button label={action.label} variant="secondary" size="sm" onPress={action.kind === 'cancel' ? onCancel : onStart} />
          ) : undefined
        }
        // The whole row starts the update, but only the button cancels one, so a stray tap can't throw a download away.
        onPress={action?.kind === 'start' ? onStart : undefined}
      />
      {progress ? (
        <View style={{ paddingHorizontal: spacing.s2, paddingBottom: spacing.s2 }}>
          <UpdateProgress value={progress.value} label={progress.label} />
        </View>
      ) : null}
      {offerBrowser ? (
        <View style={{ alignItems: 'flex-end', paddingBottom: spacing.s2 }}>
          <Button label="Open in browser" variant="ghost" size="sm" onPress={onOpenInBrowser} />
        </View>
      ) : null}
    </View>
  );
}
