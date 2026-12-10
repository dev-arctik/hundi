// src/updates/useUpdateCheck.ts
// React side of the in-app update check: the gated automatic check behind Home's banner, and the on-demand check behind Settings.
// The newer release a check finds is stored in app_settings with the last-check time and the dismissed version, so the banner survives a relaunch inside the 24 h window and Home and Settings agree.
// Nothing here installs anything: Download just opens the APK (or release page) in the browser.

import { useCallback, useEffect, useState } from 'react';
import { Linking } from 'react-native';

import { compareVersions, parseVersion } from '@/core/semver';
import { getSettings, setUpdateAvailable, setUpdateDismissedVersion, setUpdateLastCheckedAt } from '@/db';
import { useSettings } from '@/state/useSettings';

import { APP_VERSION } from './appVersion';
import { checkForUpdate, trustedReleaseUrl, type LatestRelease, type UpdateCheckResult } from './releaseCheck';

// Automatic checks run at most once per this window; Settings' manual check ignores it.
const AUTO_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

// Runs one check and records it: a definite answer (or a rate-limit refusal) stamps the time, a network or parse failure doesn't, so the next cold start retries.
async function runCheck(currentVersion: string): Promise<UpdateCheckResult> {
  const result = await checkForUpdate(currentVersion);
  if (result.kind !== 'failed' || result.rateLimited) setUpdateLastCheckedAt(new Date().toISOString());
  if (result.kind === 'available') setUpdateAvailable(result.release);
  if (result.kind === 'upToDate') setUpdateAvailable(null);
  return result;
}

// The stored release while it is still newer than this install; null once the install has caught up (or nothing is stored).
function storedReleaseIfNewer(version: string | null | undefined, url: string | null | undefined): LatestRelease | null {
  const found = parseVersion(version);
  const installed = parseVersion(APP_VERSION);
  // The stored link is re-checked on read, since app_settings can also be written by a backup import.
  const trustedUrl = trustedReleaseUrl(url);
  if (!version || !trustedUrl || !found || !installed) return null;
  return compareVersions(found, installed) > 0 ? { version, url: trustedUrl } : null;
}

// True when the last recorded check is recent; a missing, unreadable or future stamp (clock moved back) allows a check.
function checkedRecently(lastCheckedAt: string | null | undefined, now = Date.now()): boolean {
  const last = lastCheckedAt ? Date.parse(lastCheckedAt) : NaN;
  const elapsed = now - last;
  return elapsed >= 0 && elapsed < AUTO_CHECK_INTERVAL_MS;
}

// Once per process, so a Home remount never fires a second request.
let autoCheckAttempted = false;

async function runAutoCheck(): Promise<void> {
  if (autoCheckAttempted || !APP_VERSION) return;
  autoCheckAttempted = true;
  const settings = getSettings();
  // After the user installs the update, the stored release is no longer newer, so it is forgotten.
  if (settings?.updateAvailableVersion != null && !storedReleaseIfNewer(settings.updateAvailableVersion, settings.updateAvailableUrl)) {
    setUpdateAvailable(null);
  }
  if (checkedRecently(settings?.updateLastCheckedAt)) return;
  await runCheck(APP_VERSION);
}

// Opens the release download in the browser; a missing handler is swallowed rather than crashing the screen.
export function openReleaseDownload(release: LatestRelease): void {
  const url = trustedReleaseUrl(release.url);
  if (url) Linking.openURL(url).catch(() => {});
}

// Home: kicks off the gated automatic check and returns the stored release to announce, unless the user dismissed that version.
export function useUpdateBanner(): { release: LatestRelease; dismiss: () => void } | null {
  const settings = useSettings();

  useEffect(() => {
    void runAutoCheck();
  }, []);

  const available = storedReleaseIfNewer(settings?.updateAvailableVersion, settings?.updateAvailableUrl);
  if (!available || settings?.updateDismissedVersion === available.version) return null;
  return { release: available, dismiss: () => setUpdateDismissedVersion(available.version) };
}

export type ManualCheckState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'upToDate' }
  | { status: 'available'; release: LatestRelease }
  | { status: 'failed' };

// Settings: an on-demand check that always hits the network, exposing each step for the row's copy.
export function useUpdateCheck(): { state: ManualCheckState; check: () => void } {
  const [state, setState] = useState<ManualCheckState>({ status: 'idle' });

  const check = useCallback(() => {
    if (!APP_VERSION) {
      setState({ status: 'failed' });
      return;
    }
    setState({ status: 'checking' });
    void runCheck(APP_VERSION).then((result) => {
      if (result.kind === 'available') setState({ status: 'available', release: result.release });
      else if (result.kind === 'upToDate') setState({ status: 'upToDate' });
      else setState({ status: 'failed' });
    });
  }, []);

  return { state, check };
}
