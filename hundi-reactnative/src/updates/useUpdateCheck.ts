// src/updates/useUpdateCheck.ts
// React side of the in-app update: what the Notification Center's update card, the bell badge and Settings' "Check for updates" row show, and what their buttons do.
// They all read the same store (updateStore.ts) and the same stored release, so a download started on one screen shows on the other.
// Hundi downloads the APK and opens Android's install screen, where the user confirms; opening the link in the browser is the fallback.

import { useEffect } from 'react';
import { Linking } from 'react-native';

import { useSettings } from '@/state/useSettings';

import { trustedReleaseUrl, type ReleaseLink } from './releaseCheck';
import { currentNotice, currentUpdate, describeUpdate, type UpdateView } from './updateState';
import {
  cancelUpdate,
  checkNow,
  resetCheck,
  runAutoCheck,
  skipUpdate,
  startUpdate,
  storedReleaseIfNewer,
  useUpdateStore,
  type CheckStatus,
} from './updateStore';

// Opens the release download in the browser; a missing handler is swallowed rather than crashing the screen.
function openReleaseInBrowser(release: ReleaseLink): void {
  const url = trustedReleaseUrl(release.url);
  if (url) Linking.openURL(url).catch(() => {});
}

export type AppUpdate = {
  view: UpdateView;
  start: () => void;
  cancel: () => void;
  openInBrowser: () => void;
  skip: () => void;
};

function toAppUpdate(update: ReturnType<typeof currentUpdate>): AppUpdate | null {
  if (!update) return null;
  const { release } = update;
  return {
    view: describeUpdate(update),
    start: () => void startUpdate(release),
    cancel: cancelUpdate,
    openInBrowser: () => openReleaseInBrowser(release),
    skip: () => skipUpdate(release.version),
  };
}

// The stored release on offer and the version the user skipped, both from app_settings.
function useOffer(): { offered: ReleaseLink | null; skippedVersion: string | null | undefined } {
  const settings = useSettings();
  return {
    offered: storedReleaseIfNewer(settings?.updateAvailableVersion, settings?.updateAvailableUrl),
    skippedVersion: settings?.updateDismissedVersion,
  };
}

// Runs the gated automatic check once per app start.
export function useAutoUpdateCheck(): void {
  useEffect(() => {
    void runAutoCheck();
  }, []);
}

// Whether the Notification Center lists an update: feeds the bell badge and the Center's list.
// The selector returns a plain boolean, so download progress never re-renders its callers.
export function useHasUpdateNotice(): boolean {
  const { offered, skippedVersion } = useOffer();
  return useUpdateStore((s) => currentNotice(s.phase, offered, skippedVersion) != null);
}

// The Notification Center's update card. Call it in a small component of its own, because it re-renders on every percent of a download.
export function useUpdateNotice(): AppUpdate | null {
  const { offered, skippedVersion } = useOffer();
  const phase = useUpdateStore((s) => s.phase);
  return toAppUpdate(currentNotice(phase, offered, skippedVersion));
}

// Settings: the same update (even a skipped one), plus an on-demand check that always hits the network. Also re-renders during a download.
export function useUpdateCheck(): { update: AppUpdate | null; status: CheckStatus; check: () => void } {
  const { offered } = useOffer();
  const phase = useUpdateStore((s) => s.phase);
  const status = useUpdateStore((s) => s.check);

  useEffect(() => {
    resetCheck();
    return resetCheck;
  }, []);

  return { update: toAppUpdate(currentUpdate(phase, offered)), status, check: () => void checkNow() };
}
