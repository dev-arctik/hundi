// src/core/semver.ts
// Tiny numeric semver helpers for the in-app update check: parse "v1.2.3" / "1.2.3" tags and compare them.
// Pure and dependency-free; a pre-release suffix ("1.2.3-beta.1") ranks below the plain release of the same numbers.

export type Version = { major: number; minor: number; patch: number; prerelease: boolean };

// Accepts an optional leading "v", three numeric parts, and an optional "-suffix" or "+build" tail.
const VERSION_PATTERN = /^v?(\d+)\.(\d+)\.(\d+)(?:(-[0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

// Returns null for anything that isn't a plain x.y.z version, so callers can ignore odd tags.
export function parseVersion(raw: string | null | undefined): Version | null {
  const match = VERSION_PATTERN.exec((raw ?? '').trim());
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] != null,
  };
}

// Negative when a < b, zero when equal, positive when a > b.
export function compareVersions(a: Version, b: Version): number {
  if (a.major !== b.major) return a.major - b.major;
  if (a.minor !== b.minor) return a.minor - b.minor;
  if (a.patch !== b.patch) return a.patch - b.patch;
  // Same numbers: the full release outranks its pre-release.
  return Number(!a.prerelease) - Number(!b.prerelease);
}

// The display form without the "v" prefix or any suffix, e.g. "1.2.3".
export function formatVersion(v: Version): string {
  return `${v.major}.${v.minor}.${v.patch}`;
}
