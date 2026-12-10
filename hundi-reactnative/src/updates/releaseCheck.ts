// src/updates/releaseCheck.ts
// Hundi's only network call: asks GitHub for the latest published release and says whether it is newer than this install.
// It sends nothing about the user (no auth, no ids, no body), only a plain GET with GitHub's JSON Accept header.
// parseLatestRelease is pure so the JSON handling can be reasoned about without the network.

import { compareVersions, formatVersion, parseVersion } from '@/core/semver';

export const LATEST_RELEASE_URL = 'https://api.github.com/repos/dev-arctik/hundi/releases/latest';

// Long enough for a slow mobile link, short enough that a dead network never leaves Settings spinning.
const REQUEST_TIMEOUT_MS = 10_000;

export type LatestRelease = {
  /** Display version without the "v", e.g. "1.0.4". */
  version: string;
  /** Direct .apk download when the release has one, else the release page. */
  url: string;
};

// `upToDate` also covers "no release published yet" (HTTP 404), which is a definitive answer, not a failure.
// `failed.rateLimited` tells the caller GitHub refused us, so retrying soon would only make it worse.
export type UpdateCheckResult =
  | { kind: 'available'; release: LatestRelease }
  | { kind: 'upToDate' }
  | { kind: 'failed'; rateLimited: boolean };

type GithubAsset = { name?: unknown; browser_download_url?: unknown };

// Every Download link (the asset and the release page alike) lives under this prefix on github.com.
const RELEASES_URL_PREFIX = 'https://github.com/dev-arctik/hundi/releases/';

// Only links into Hundi's own GitHub releases are ever opened, so a hostile API payload, stored value or imported backup can't point Download at another site or scheme.
export function trustedReleaseUrl(value: unknown): string | null {
  return typeof value === 'string' && value.startsWith(RELEASES_URL_PREFIX) ? value : null;
}

// Turns the /releases/latest JSON into a version + download link, or null when it isn't a usable stable release.
export function parseLatestRelease(json: unknown): LatestRelease | null {
  if (typeof json !== 'object' || json === null) return null;
  const release = json as Record<string, unknown>;
  // /latest already excludes these, but the guard keeps a misconfigured release from being offered.
  if (release.draft === true || release.prerelease === true) return null;
  const parsed = parseVersion(typeof release.tag_name === 'string' ? release.tag_name : null);
  if (!parsed || parsed.prerelease) return null;

  const assets = Array.isArray(release.assets) ? (release.assets as GithubAsset[]) : [];
  const apk = assets.find((a) => typeof a.name === 'string' && a.name.toLowerCase().endsWith('.apk'));
  const url = trustedReleaseUrl(apk?.browser_download_url) ?? trustedReleaseUrl(release.html_url);
  if (!url) return null;

  return { version: formatVersion(parsed), url };
}

// Never throws: every network, HTTP or JSON problem collapses into `failed` so callers can stay silent.
export async function checkForUpdate(currentVersion: string): Promise<UpdateCheckResult> {
  const current = parseVersion(currentVersion);
  if (!current) return { kind: 'failed', rateLimited: false };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(LATEST_RELEASE_URL, {
      method: 'GET',
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });
    if (response.status === 404) return { kind: 'upToDate' };
    if (response.status === 403 || response.status === 429) return { kind: 'failed', rateLimited: true };
    if (!response.ok) return { kind: 'failed', rateLimited: false };

    const latest = parseLatestRelease(await response.json());
    if (!latest) return { kind: 'failed', rateLimited: false };
    const latestVersion = parseVersion(latest.version);
    return latestVersion && compareVersions(latestVersion, current) > 0
      ? { kind: 'available', release: latest }
      : { kind: 'upToDate' };
  } catch {
    // Offline, timed out (abort) or unparseable JSON.
    return { kind: 'failed', rateLimited: false };
  } finally {
    clearTimeout(timer);
  }
}
