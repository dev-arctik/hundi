// src/components/UpdateCard.tsx
// The Notification Center's app-update card: a NotificationCard with download progress and the current step's actions (Update, Cancel, Install, Try again, browser, skip).
// Presentational: the copy and which actions apply come from describeUpdate (src/updates/updateState.ts). Settings shows the same view as an UpdateRow.

import { brandGradients, useTheme } from '@/theme';
import type { UpdateView } from '@/updates/updateState';

import { NotificationCard, type NotificationCardAction } from './NotificationCard';
import { UpdateProgress } from './UpdateProgress';

type UpdateCardProps = {
  view: UpdateView;
  /** Update, Install and Try again. */
  onStart: () => void;
  onCancel: () => void;
  onOpenInBrowser: () => void;
  /** Removes the card for this version only. */
  onSkip: () => void;
};

export function UpdateCard({ view, onStart, onCancel, onOpenInBrowser, onSkip }: UpdateCardProps) {
  const theme = useTheme();
  const { tone, title, body, progress, action, offerBrowser, canSkip } = view;

  // The main action goes last, like the Center's other cards.
  const actions: NotificationCardAction[] = [];
  if (canSkip) actions.push({ label: 'Skip this version', muted: true, onPress: onSkip });
  // With nothing to start inside Hundi, the browser is the main way forward.
  if (offerBrowser) actions.push({ label: 'Open in browser', primary: !action, onPress: onOpenInBrowser });
  if (action?.kind === 'start') actions.push({ label: action.label, primary: true, onPress: onStart });
  if (action?.kind === 'cancel') actions.push({ label: action.label, onPress: onCancel });

  return (
    <NotificationCard
      icon="system_update"
      // Constant amber, matching the Center's other warning cards.
      iconColor={tone === 'warn' ? brandGradients.amber[0] : theme.accent}
      title={title}
      body={body}
      actions={actions}
    >
      {progress ? <UpdateProgress value={progress.value} label={progress.label} /> : null}
    </NotificationCard>
  );
}
