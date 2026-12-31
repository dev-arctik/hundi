// src/updates/updateStore.ts
// The one update state the Notification Center and Settings share: the on-demand check, plus the download-and-install phases (see updateState.ts).
// It lives outside React, so a download keeps going when a screen unmounts and a second tap anywhere joins it instead of starting another.
// The found release itself stays in app_settings, so it survives a relaunch.

import { AppState } from 'react-native';
import { create } from 'zustand';

import { compareVersions, parseVersion } from '@/core/semver';
import { getSettings, setUpdateAvailable, setUpdateDismissedVersion, setUpdateLastCheckedAt } from '@/db';

import {
  deleteAllDownloads,
  deleteLeftoverDownloads,
  downloadApk,
  findDownloadedApk,
  openInstallScreen,
  type ApkDownload,
} from './apkInstaller';
import { APP_VERSION } from './appVersion';
import { checkForUpdate, trustedReleaseUrl, type ReleaseLink, type UpdateCheckResult } from './releaseCheck';
import { downloadPercent, isBusy, type UpdateFailure, type UpdatePhase } from './updateState';

// Automatic checks run at most once per this window; Settings' manual check ignores it.
const AUTO_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

// An available release isn't a status here: it is read from app_settings, so both screens agree on it.
export type CheckStatus = 'idle' | 'checking' | 'upToDate' | 'failed';

type UpdateState = { check: CheckStatus; phase: UpdatePhase };

export const useUpdateStore = create<UpdateState>(() => ({ check: 'idle', phase: { kind: 'idle' } }));

const setPhase = (phase: UpdatePhase) => useUpdateStore.setState({ phase });
const fail = (release: ReleaseLink, reason: UpdateFailure) => setPhase({ kind: 'failed', release, reason });

// ── Checking ─────────────────────────────────────────────────────────────────

// Runs one check and records it: a definite answer (or a rate-limit refusal) stamps the time, a network or parse failure doesn't, so the next cold start retries.
async function runCheck(currentVersion: string): Promise<UpdateCheckResult> {
  const result = await checkForUpdate(currentVersion);
  if (result.kind !== 'failed' || result.rateLimited) setUpdateLastCheckedAt(new Date().toISOString());
  if (result.kind === 'available') setUpdateAvailable(result.release);
  if (result.kind === 'upToDate') setUpdateAvailable(null);
  return result;
}

// The stored release while it is still newer than this install; null once the install has caught up (or nothing is stored).
export function storedReleaseIfNewer(version: string | null | undefined, url: string | null | undefined): ReleaseLink | null {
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

// Once per process, so a remount of the tabs never fires a second request.
let autoCheckAttempted = false;

// App start: tidies old downloads, brings back a finished one, then asks GitHub if the daily check is due.
export async function runAutoCheck(): Promise<void> {
  if (autoCheckAttempted || !APP_VERSION) return;
  autoCheckAttempted = true;
  const settings = getSettings();
  const stored = storedReleaseIfNewer(settings?.updateAvailableVersion, settings?.updateAvailableUrl);
  // After the user installs the update, the stored release is no longer newer, so it is forgotten.
  if (settings?.updateAvailableVersion != null && !stored) setUpdateAvailable(null);

  if (!isBusy(useUpdateStore.getState().phase)) {
    deleteLeftoverDownloads(APP_VERSION);
    // A skipped version stays quiet even if its file is still here.
    if (stored && stored.version !== settings?.updateDismissedVersion && findDownloadedApk(stored.version)) {
      setPhase({ kind: 'ready', release: stored, installTried: false });
    }
  }

  if (checkedRecently(settings?.updateLastCheckedAt)) return;
  await runCheck(APP_VERSION);
}

// Bumped to disown a manual check whose screen has closed.
let checkId = 0;

export async function checkNow(): Promise<void> {
  if (useUpdateStore.getState().check === 'checking') return;
  if (!APP_VERSION) {
    useUpdateStore.setState({ check: 'failed' });
    return;
  }
  const id = ++checkId;
  useUpdateStore.setState({ check: 'checking' });
  const result = await runCheck(APP_VERSION);
  if (id !== checkId) return;
  useUpdateStore.setState({ check: result.kind === 'available' ? 'idle' : result.kind });
}

// "You're up to date" is only true at the moment of asking, so Settings forgets it when it opens and closes.
export function resetCheck(): void {
  checkId += 1;
  useUpdateStore.setState({ check: 'idle' });
}

// ── Download and install ─────────────────────────────────────────────────────

// Bumped by every start and cancel; async steps compare it so a cancelled attempt can't change the state later.
let attemptId = 0;
let activeDownload: ApkDownload | null = null;

async function install(release: ReleaseLink, file: Parameters<typeof openInstallScreen>[0], id: number): Promise<void> {
  // Android blocks opening a screen from the background and would leave the launch pending forever, so wait for a tap on Install instead.
  if (AppState.currentState !== 'active') {
    setPhase({ kind: 'ready', release, installTried: false });
    return;
  }
  setPhase({ kind: 'installing', release });
  try {
    await openInstallScreen(file);
    if (id === attemptId) setPhase({ kind: 'ready', release, installTried: true });
  } catch {
    if (id === attemptId) fail(release, 'installScreen');
  }
}

// Update, Install and Try again all come here: a finished download goes straight to the install screen, anything else starts from a fresh look at the release.
export async function startUpdate(tapped: ReleaseLink): Promise<void> {
  if (!APP_VERSION || isBusy(useUpdateStore.getState().phase)) return;
  const id = ++attemptId;

  const alreadyDownloaded = findDownloadedApk(tapped.version);
  if (alreadyDownloaded) return install(tapped, alreadyDownloaded, id);

  // Asking again gives the APK's size (app_settings only keeps the link) and picks up a release newer than the one on screen.
  setPhase({ kind: 'preparing', release: tapped });
  const result = await runCheck(APP_VERSION);
  if (id !== attemptId) return;
  if (result.kind === 'failed') return fail(tapped, result.rateLimited ? 'busy' : 'download');
  if (result.kind === 'upToDate') {
    // The release was withdrawn after it was announced.
    useUpdateStore.setState({ check: 'upToDate', phase: { kind: 'idle' } });
    return;
  }

  const { apk, version, url } = result.release;
  const release: ReleaseLink = { version, url };
  if (!apk) return fail(release, 'noApk');
  const newerDownloaded = findDownloadedApk(version);
  if (newerDownloaded) return install(release, newerDownloaded, id);

  const showProgress = (bytesWritten: number) =>
    setPhase({ kind: 'downloading', release, bytesWritten, totalBytes: apk.sizeBytes });
  showProgress(0);
  let shownPercent = 0;
  const download = downloadApk(version, apk, (bytesWritten) => {
    // Native reports ten times a second; one render per whole percent is enough.
    const percent = downloadPercent(bytesWritten, apk.sizeBytes);
    if (id !== attemptId || percent === shownPercent) return;
    shownPercent = percent;
    showProgress(bytesWritten);
  });
  activeDownload = download;
  const outcome = await download.result;
  if (id !== attemptId) return;
  activeDownload = null;

  if (outcome.kind === 'done') return install(release, outcome.file, id);
  fail(release, outcome.kind === 'sizeMismatch' ? 'sizeMismatch' : 'download');
}

export function cancelUpdate(): void {
  const { phase } = useUpdateStore.getState();
  if (phase.kind !== 'preparing' && phase.kind !== 'downloading') return;
  attemptId += 1;
  activeDownload?.cancel();
  activeDownload = null;
  setPhase({ kind: 'idle' });
}

// Removes the Notification Center's card for this version and frees the space its download takes; Settings can still fetch it again.
export function skipUpdate(version: string): void {
  if (isBusy(useUpdateStore.getState().phase)) return;
  setUpdateDismissedVersion(version);
  deleteAllDownloads();
  setPhase({ kind: 'idle' });
}
