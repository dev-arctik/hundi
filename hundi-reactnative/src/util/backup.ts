// src/util/backup.ts
// File I/O for Settings → Import & Export. Wraps expo-file-system (SDK 56 File
// API) + expo-sharing + expo-document-picker so the screen stays UI-only. Writes
// the export JSON to the cache dir and hands it to the OS share sheet; reads a
// user-picked file back as text for import. The DB serialize/restore logic lives
// in the repository (exportAllData / importAllData) — this only moves bytes.

import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';

// "hundi-backup-2026-06-12.json" — date-stamped so multiple exports don't clash.
function backupFileName(ext: 'json' | 'csv'): string {
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `hundi-backup-${stamp}.${ext}`;
}

// Write `contents` to a cache file and open the OS share sheet on it. The cache
// file is transient (the OS may reclaim it) — that's fine, the user shares it out
// to Drive / email / Files immediately. Returns false if sharing is unavailable.
export async function writeAndShare(contents: string, ext: 'json' | 'csv'): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  const file = new File(Paths.cache, backupFileName(ext));
  // Overwrite any stale same-name file from an earlier export this same day.
  if (file.exists) file.delete();
  file.create();
  file.write(contents);
  await Sharing.shareAsync(file.uri, {
    mimeType: ext === 'json' ? 'application/json' : 'text/csv',
    dialogTitle: 'Export Hundi backup',
  });
  return true;
}

// Pick a JSON file and return its text, or null if the user cancelled. Throws a
// user-friendly Error only on a genuine read failure.
export async function pickJsonText(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'application/json',
    copyToCacheDirectory: true, // ensures a stable file:// uri we can read
  });
  if (result.canceled || result.assets.length === 0) return null;
  const asset = result.assets[0];
  try {
    const file = new File(asset.uri);
    return await file.text();
  } catch {
    throw new Error("Couldn't read that file. Make sure it's a Hundi backup and try again.");
  }
}
