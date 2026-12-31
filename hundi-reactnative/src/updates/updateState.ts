// src/updates/updateState.ts
// The in-app update's state machine as plain data: its phases, which one a screen should show, the copy for each, and the names of downloaded files.
// Pure (no React, network or file access), so updateStore.ts owns the transitions and apkInstaller.ts owns the native calls.

import { compareVersions, parseVersion } from '@/core/semver';

import type { ReleaseLink } from './releaseCheck';

export type UpdateFailure =
  /** Offline, a dropped or refused download, or not enough free space. */
  | 'download'
  /** GitHub is rate-limiting this network. */
  | 'busy'
  /** The finished file isn't the size GitHub published. */
  | 'sizeMismatch'
  /** The release has no APK Hundi can download itself. */
  | 'noApk'
  /** Android's install screen wouldn't open. */
  | 'installScreen';

export type UpdatePhase =
  | { kind: 'idle' }
  /** Asking GitHub for the current APK link and size. */
  | { kind: 'preparing'; release: ReleaseLink }
  | { kind: 'downloading'; release: ReleaseLink; bytesWritten: number; totalBytes: number }
  /** Verified file on disk; `installTried` means the user already came back from Android's install screen without updating. */
  | { kind: 'ready'; release: ReleaseLink; installTried: boolean }
  /** Android's install screen is open. */
  | { kind: 'installing'; release: ReleaseLink }
  | { kind: 'failed'; release: ReleaseLink; reason: UpdateFailure };

// While one of these runs, another Update tap is ignored, so there is never a second download or install screen.
export function isBusy(phase: UpdatePhase): boolean {
  return phase.kind === 'preparing' || phase.kind === 'downloading' || phase.kind === 'installing';
}

// Pairs the phase with the release a screen should talk about, or null when there is nothing to offer.
// Running work is always shown, but a finished or failed attempt only counts for the version on offer, so a newer release starts fresh.
export function currentUpdate(phase: UpdatePhase, offered: ReleaseLink | null): { release: ReleaseLink; phase: UpdatePhase } | null {
  if (phase.kind !== 'idle' && (isBusy(phase) || phase.release.version === offered?.version)) {
    return { release: phase.release, phase };
  }
  return offered ? { release: offered, phase: { kind: 'idle' } } : null;
}

// The same for the Notification Center and its bell badge, which leave out a version the user skipped unless they have since started updating to it.
export function currentNotice(
  phase: UpdatePhase,
  offered: ReleaseLink | null,
  skippedVersion: string | null | undefined,
): ReturnType<typeof currentUpdate> {
  const update = currentUpdate(phase, offered);
  return update?.phase.kind === 'idle' && update.release.version === skippedVersion ? null : update;
}

// ── Progress ─────────────────────────────────────────────────────────────────

export function downloadPercent(bytesWritten: number, totalBytes: number): number {
  return Math.min(100, Math.floor((bytesWritten / totalBytes) * 100));
}

function megabytes(bytes: number): string {
  return (bytes / 1_000_000).toFixed(1);
}

// ── Copy ─────────────────────────────────────────────────────────────────────

export type UpdateView = {
  tone: 'info' | 'warn';
  title: string;
  body: string;
  progress: { value: number; label: string } | null;
  action: { kind: 'start' | 'cancel'; label: string } | null;
  /** Show the browser download as the way out. */
  offerBrowser: boolean;
  /** "Skip this version" makes sense only while nothing is running. */
  canSkip: boolean;
};

const FAILURE_COPY: Record<UpdateFailure, { title: string; body: string }> = {
  download: { title: "Couldn't download the update", body: 'Check your connection and free space, then try again.' },
  busy: { title: "Couldn't download the update", body: 'GitHub is limiting requests right now. Try again later or use your browser.' },
  sizeMismatch: { title: "The download didn't finish properly", body: 'The file was incomplete, so it was removed. Try again.' },
  noApk: { title: 'This update needs your browser', body: "It can't be downloaded inside Hundi." },
  installScreen: { title: "Couldn't open the install screen", body: 'The update is downloaded. Try again or use your browser.' },
};

export function describeUpdate({ release, phase }: { release: ReleaseLink; phase: UpdatePhase }): UpdateView {
  const base: UpdateView = {
    tone: 'info',
    title: `Hundi ${release.version} is available`,
    body: 'Install it over this version to keep all your data.',
    progress: null,
    action: null,
    offerBrowser: false,
    canSkip: false,
  };
  switch (phase.kind) {
    case 'idle':
      return { ...base, action: { kind: 'start', label: 'Update' }, canSkip: true };
    case 'preparing':
      return { ...base, body: 'Getting the download ready…', action: { kind: 'cancel', label: 'Cancel' } };
    case 'downloading':
      return {
        ...base,
        title: `Downloading Hundi ${release.version}`,
        body: 'Keep Hundi open until it finishes.',
        progress: {
          value: phase.bytesWritten / phase.totalBytes,
          label: `${megabytes(phase.bytesWritten)} of ${megabytes(phase.totalBytes)} MB`,
        },
        action: { kind: 'cancel', label: 'Cancel' },
      };
    case 'ready':
      return {
        ...base,
        title: `Hundi ${release.version} is ready to install`,
        body: phase.installTried ? 'Not installed yet. If Android asks, allow installs from Hundi.' : 'Installing keeps all your data.',
        action: { kind: 'start', label: 'Install' },
        offerBrowser: phase.installTried,
        canSkip: true,
      };
    case 'installing':
      return { ...base, title: `Installing Hundi ${release.version}`, body: "Confirm on Android's install screen." };
    case 'failed':
      return {
        ...base,
        ...FAILURE_COPY[phase.reason],
        tone: 'warn',
        action: phase.reason === 'noApk' ? null : { kind: 'start', label: 'Try again' },
        offerBrowser: true,
        canSkip: true,
      };
  }
}

// ── Downloaded file names ────────────────────────────────────────────────────
// A finished file is named after its version and exact size ("hundi-1.0.6-57463453.apk"), so it can be recognised and re-verified after a restart, even offline and without a database column.
// An unfinished one ends in ".part" and is never offered for install.

const APK_NAME_PATTERN = /^hundi-(\d+\.\d+\.\d+)-(\d+)\.apk$/;

export function apkFileName(version: string, sizeBytes: number): string {
  return `hundi-${version}-${sizeBytes}.apk`;
}

export function parseApkFileName(name: string): { version: string; sizeBytes: number } | null {
  const match = APK_NAME_PATTERN.exec(name);
  return match ? { version: match[1], sizeBytes: Number(match[2]) } : null;
}

// The startup clean-up rule: keep only finished APKs that are still newer than the installed app.
export function isLeftoverDownload(name: string, installedVersion: string): boolean {
  const downloaded = parseVersion(parseApkFileName(name)?.version);
  const installed = parseVersion(installedVersion);
  return !downloaded || !installed || compareVersions(downloaded, installed) <= 0;
}
