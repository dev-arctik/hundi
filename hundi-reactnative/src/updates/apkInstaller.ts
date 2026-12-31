// src/updates/apkInstaller.ts
// The native side of the in-app update: downloads the APK into the cache folder, finds or deletes downloaded files, and opens Android's install screen.
// Holds no update state (updateStore.ts does); Android itself refuses an APK that isn't signed with the installed app's key.

import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';
import { AppState } from 'react-native';

import type { ApkAsset } from './releaseCheck';
import { apkFileName, isLeftoverDownload, parseApkFileName } from './updateState';

const APK_MIME_TYPE = 'application/vnd.android.package-archive';
const ACTION_VIEW = 'android.intent.action.VIEW';
// Lets the install screen, a different app, read this one file.
const FLAG_GRANT_READ_URI_PERMISSION = 1;

// A folder of its own, so clean-up can never touch anything else in the cache.
const updatesDirectory = () => new Directory(Paths.cache, 'updates');

// Best effort: a file that can't be listed or deleted only costs cache space, which Android reclaims itself.
function deleteDownloads(shouldDelete: (name: string) => boolean): void {
  try {
    const directory = updatesDirectory();
    if (!directory.exists) return;
    for (const entry of directory.list()) {
      if (!shouldDelete(entry.name)) continue;
      try {
        entry.delete();
      } catch {
        // Already gone.
      }
    }
  } catch {
    // Folder unreadable.
  }
}

export function deleteAllDownloads(): void {
  deleteDownloads(() => true);
}

// Drops half-finished files from a killed app and APKs the install has caught up with.
export function deleteLeftoverDownloads(installedVersion: string): void {
  deleteDownloads((name) => isLeftoverDownload(name, installedVersion));
}

// The finished download of this version, or null when there is none or its size no longer matches its name.
export function findDownloadedApk(version: string): File | null {
  try {
    const directory = updatesDirectory();
    if (!directory.exists) return null;
    for (const entry of directory.list()) {
      const parsed = parseApkFileName(entry.name);
      if (entry instanceof File && parsed?.version === version && entry.size === parsed.sizeBytes) return entry;
    }
  } catch {
    // Unreadable cache counts as "not downloaded".
  }
  return null;
}

export type DownloadResult = { kind: 'done'; file: File } | { kind: 'sizeMismatch' } | { kind: 'failed' };

export type ApkDownload = {
  /** Never rejects. After cancel() it may never settle either (the native task can drop its promise), so callers must not wait on it. */
  result: Promise<DownloadResult>;
  /** Stops the transfer and removes the partial file. */
  cancel: () => void;
};

// Best effort, like deleteDownloads.
function deleteFile(file: File): void {
  try {
    if (file.exists) file.delete();
  } catch {
    // Already gone.
  }
}

// Starts downloading, replacing whatever was downloaded before.
// Once started it only touches its own partial file, because a cancelled transfer can settle late, while the next one is already running.
export function downloadApk(version: string, apk: ApkAsset, onProgress: (bytesWritten: number) => void): ApkDownload {
  let cancelled = false;
  let stopTransfer = () => {};

  const run = async (): Promise<DownloadResult> => {
    let partial: File | null = null;
    try {
      deleteAllDownloads();
      const directory = updatesDirectory();
      directory.create({ intermediates: true, idempotent: true });
      // A name per attempt, so a cancelled transfer that is still winding down can't write into the next one's file.
      const ownFile = new File(directory, `${Crypto.randomUUID()}.part`);
      partial = ownFile;
      const task = File.createDownloadTask(apk.url, ownFile, { onProgress: ({ bytesWritten }) => onProgress(bytesWritten) });
      stopTransfer = () => {
        task.cancel();
        deleteFile(ownFile);
      };
      if (!cancelled) await task.downloadAsync();
      if (!cancelled && ownFile.size === apk.sizeBytes) {
        // Renamed only after the size check, so a file with the final name is always complete.
        ownFile.rename(apkFileName(version, apk.sizeBytes));
        return { kind: 'done', file: ownFile };
      }
      // Also after a cancel: the transfer may have recreated the file while winding down.
      deleteFile(ownFile);
      return { kind: cancelled ? 'failed' : 'sizeMismatch' };
    } catch {
      if (partial) deleteFile(partial);
      return { kind: 'failed' };
    }
  };

  return {
    result: run(),
    cancel: () => {
      cancelled = true;
      stopTransfer();
    },
  };
}

// Resolves the next time Hundi comes back to the foreground.
function nextForeground(): { returned: Promise<void>; stop: () => void } {
  let stop = () => {};
  const returned = new Promise<void>((resolve) => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') resolve();
    });
    stop = () => subscription.remove();
  });
  return { returned, stop };
}

// Opens Android's install screen and resolves once the user is back in Hundi; rejects if it can't be opened.
// A successful install replaces and closes the app, so resolving means "not installed (yet)".
export async function openInstallScreen(file: File): Promise<void> {
  const foreground = nextForeground();
  try {
    // Some install screens never report a result, and coming back to Hundi answers the same question.
    await Promise.race([
      startActivityAsync(ACTION_VIEW, { data: file.contentUri, type: APK_MIME_TYPE, flags: FLAG_GRANT_READ_URI_PERMISSION }),
      foreground.returned,
    ]);
  } finally {
    foreground.stop();
  }
}
