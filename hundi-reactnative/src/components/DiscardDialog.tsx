// src/components/DiscardDialog.tsx
// Shared unsaved-changes warning — the RN counterpart of the .pen QEVt8
// (dialog-icon-led) discard frames: Add Income z2UKv / Edit Income GVfNq /
// Edit Split xHvKp differ only by copy, so this is ONE component with title/body
// props. Centered warning glyph, ghost "Keep editing", danger "Discard".

import { Dialog } from './Dialog';

type DiscardDialogProps = {
  visible: boolean;
  /** e.g. "Discard this income?" / "Discard changes?". */
  title: string;
  /** e.g. "Your edits to this income won't be saved.". */
  body: string;
  /** Keep editing — close the dialog, stay on the screen. */
  onKeep: () => void;
  /** Discard — proceed with leaving the screen. */
  onDiscard: () => void;
};

export function DiscardDialog({ visible, title, body, onKeep, onDiscard }: DiscardDialogProps) {
  return (
    <Dialog
      visible={visible}
      onClose={onKeep}
      icon="warning"
      title={title}
      body={body}
      actions={[
        { label: 'Keep editing', variant: 'ghost', onPress: onKeep },
        { label: 'Discard', variant: 'danger', onPress: onDiscard },
      ]}
    />
  );
}
