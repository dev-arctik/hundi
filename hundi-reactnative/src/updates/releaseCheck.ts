// src/updates/releaseCheck.ts
// Asks GitHub for the latest published release and says whether it is newer than this install.
// Hundi talks to the network in two places only: this check, and the APK download the user starts from it (apkInstaller.ts).
// It sends nothing about the user (no auth, no ids, no body), only a plain GET with GitHub's JSON Accept header.
// parseLatestRelease is pure so the JSON handling can be reasoned about without the network.

import { compareVersions, formatVersion, parseVersion } from '@/core/semver';

export const LATEST_RELEASE_URL = 'https://api.github.com/repos/dev-arctik/hundi/releases/latest';

// Long enough for a slow mobile link, short enough that a dead network never leaves Settings spinning.
const REQUEST_TIMEOUT_MS = 10_000;

// What app_settings remembers about a found release: enough to announce it and to open it in the browser.
export type ReleaseLink = {
  /** Display version without the "v", e.g. "1.0.4". */
  version: string;
  /** Direct .apk download when the release has one, else the release page. */
  url: string;
};

export type ApkAsset = {
  url: string;
  /** Exact file size GitHub reports, which the finished download must match. */
  sizeBytes: number;
};

export type LatestRelease = ReleaseLink & {
  /** The file Hundi can download itself, or null when the release only has something a browser can open. */
  apk: ApkAsset | null;
};

// `upToDate` also covers "no release published yet" (HTTP 404), which is a definitive answer, not a failure.
// `failed.rateLimited` tells the caller GitHub refused us, so retrying soon would only make it worse.
export type UpdateCheckResult =
  | { kind: 'available'; release: LatestRelease }
  | { kind: 'upToDate' }
  | { kind: 'failed'; rateLimited: boolean };

type GithubAsset = { name?: unknown; browser_download_url?: unknown; size?: unknown };

// Every Download link (the asset and the release page alike) lives on this host, under this path.
const RELEASES_HOST = 'github.com';
const RELEASES_PATH_PREFIX = '/dev-arctik/hundi/releases/';
// Uploaded files sit one level deeper than release pages.
const ASSET_PATH_PREFIX = `${RELEASES_PATH_PREFIX}download/`;

// Checks on the RAW string, because URL quietly normalises these away (it resolves "..", turns a backslash into "/", trims spaces and drops a default ":443").
// Refuses any whitespace, control character or backslash, any ":" in the authority (an explicit port or a password), and any "." or ".." path segment, even percent-encoded.
function hasUnsafeRawForm(raw: string): boolean {
  if (/[\s\u0000-\u001f\u007f\\]/.test(raw)) return true;
  const authorityAndPath = /^[A-Za-z][A-Za-z0-9+.-]*:\/\/([^/?#]*)([^?#]*)/.exec(raw);
  if (!authorityAndPath) return true;
  const [, authority, path] = authorityAndPath;
  if (authority.includes(':')) return true;
  return path.split('/').some((segment) => {
    let decoded: string;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      return true; // a malformed escape such as "%zz"
    }
    // An encoded "/" would let a segment smuggle a ".." past this split.
    return decoded === '.' || decoded === '..' || decoded.includes('/');
  });
}

// Only links into Hundi's own GitHub releases are ever opened, so a hostile API payload, stored value or imported backup can't point Download at another site or scheme.
// URL here is Expo's WHATWG polyfill (whatwg-url-minimum) under Hermes and the WHATWG URL under node, so the field checks below mean the same on both.
// Returns the normalised href (scheme and host lowercased) or null.
//   https://github.com/dev-arctik/hundi/releases/download/v1.0.4/hundi-v1.0.4.apk -> passes (asset)
//   https://github.com/dev-arctik/hundi/releases/tag/v1.0.4                      -> passes (tag page)
//   HTTPS://GitHub.com/dev-arctik/hundi/releases/tag/v1.0.4                      -> passes, returned lowercased
//   https://github.com/dev-arctik/hundi/releases/../../other/repo                -> null ("..")
//   https://github.com/dev-arctik/hundi/releases/%2e%2e/%2E./x                   -> null (encoded "..")
//   https://github.com/dev-arctik/hundi/releases/.%2e/x                          -> null (mixed "..")
//   https://github.com/dev-arctik/hundi/releases/./tag/v1.0.4                    -> null (".")
//   https://github.com/dev-arctik/hundi/releases/..%2fx                          -> null (encoded "/")
//   https://github.com/dev-arctik/hundi/releases\tag/v1.0.4                      -> null (backslash)
//   http://github.com/dev-arctik/hundi/releases/tag/v1.0.4                       -> null (not https)
//   https://github.com.evil.com/dev-arctik/hundi/releases/tag/v1.0.4             -> null (host)
//   https://github.com./dev-arctik/hundi/releases/tag/v1.0.4                     -> null (trailing dot)
//   https://evil.com/github.com/dev-arctik/hundi/releases/tag/v1.0.4             -> null (host)
//   https://user@github.com/dev-arctik/hundi/releases/tag/v1.0.4                 -> null (username)
//   https://github.com:443/dev-arctik/hundi/releases/tag/v1.0.4                  -> null (explicit port)
//   https://github.com/dev-arctik/hundi-fake/releases/tag/v1.0.4                 -> null (other repo)
//   " https://github.com/dev-arctik/hundi/releases/tag/v1.0.4"                   -> null (whitespace)
//   "", null, 42, {}                                                             -> null
export function trustedReleaseUrl(value: unknown): string | null {
  if (typeof value !== 'string' || hasUnsafeRawForm(value)) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  const trusted =
    url.protocol === 'https:' &&
    url.hostname === RELEASES_HOST &&
    url.username === '' &&
    url.password === '' &&
    url.port === '' &&
    url.pathname.startsWith(RELEASES_PATH_PREFIX);
  return trusted ? url.href : null;
}

// The asset as something Hundi may download and hand to Android: a trusted link to an uploaded .apk file with a known size, else null.
function downloadableApk(asset: GithubAsset | undefined): ApkAsset | null {
  const url = trustedReleaseUrl(asset?.browser_download_url);
  const sizeBytes = asset?.size;
  if (!url || typeof sizeBytes !== 'number' || !Number.isSafeInteger(sizeBytes) || sizeBytes <= 0) return null;
  const { pathname } = new URL(url);
  return pathname.startsWith(ASSET_PATH_PREFIX) && pathname.toLowerCase().endsWith('.apk') ? { url, sizeBytes } : null;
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

  return { version: formatVersion(parsed), url, apk: downloadableApk(apk) };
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
