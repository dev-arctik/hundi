// src/components/UpdateBanner.tsx
// Home's "new version available" notice: the shared info Banner with Download and Skip actions underneath.
// The actions sit below the card, the same Banner + button-row pattern as the blocked-notifications notice in Settings → Notifications.

import { View } from 'react-native';

import { spacing } from '@/theme';

import { Banner } from './Banner';
import { Button } from './Button';

type UpdateBannerProps = {
  /** Display version of the newer release, e.g. "1.0.4". */
  version: string;
  onDownload: () => void;
  /** Hides the banner for this version only. */
  onDismiss: () => void;
};

export function UpdateBanner({ version, onDownload, onDismiss }: UpdateBannerProps) {
  return (
    <View style={{ gap: spacing.s3, alignItems: 'flex-start' }}>
      <Banner
        variant="info"
        icon="system_update"
        title={`Hundi ${version} is available`}
        body="Install it over this version to keep all your data."
      />
      <View style={{ flexDirection: 'row', gap: spacing.s2 }}>
        <Button label="Download" variant="secondary" size="sm" icon="download" onPress={onDownload} />
        <Button label="Skip this version" variant="ghost" size="sm" muted onPress={onDismiss} />
      </View>
    </View>
  );
}
