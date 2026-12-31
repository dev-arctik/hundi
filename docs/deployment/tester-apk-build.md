# Deployment: Release APK Build (GitHub Releases)

**Last Updated:** 2026-12-10
**Status:** Active
**Type:** Infrastructure Setup
**Environment(s):** Public sideload via GitHub Releases on `dev-arctik/hundi` (not Play Store)

---

## Overview

This is the runbook for building a signed release APK of Hundi and publishing it as a GitHub Release on [dev-arctik/hundi](https://github.com/dev-arctik/hundi). Hundi has **no EAS project** (`hundi-reactnative/eas.json` does not exist). `android/` is a **local prebuild** (output of `npx expo prebuild`, **gitignored** via `/android` in `hundi-reactnative/.gitignore`), so the canonical path is a local Gradle build, not `eas build`.

Because `android/` is not tracked, anything hand-edited inside it is reset whenever the prebuild is regenerated. That is why every durable native setting lives in tracked files:

| Concern | Tracked source of truth |
|---------|-------------------------|
| Version (`versionName` / `versionCode`) | `hundi-reactnative/app.json` |
| Release signing config | `hundi-reactnative/plugins/withReleaseSigning.js` (Expo config plugin, registered in `app.json` `plugins`) |
| Keystore + passwords | Outside the repo: `~/.android-keys/` and `~/.gradle/gradle.properties` |
| The release itself (checks, build, verify, publish) | `scripts/release.sh` (see [One-Command Release](#one-command-release)) |

The app itself depends on this release format: on start (at most once per 24 h) and from **Settings → Check for updates**, it reads `https://api.github.com/repos/dev-arctik/hundi/releases/latest`, parses the tag as `vX.Y.Z`, and offers the first `.apk` asset (`hundi-reactnative/src/updates/releaseCheck.ts`). Builds after 1.0.5 download it inside Hundi and open Android's install screen; 1.0.3–1.0.5 open it in the browser. See [Publish on GitHub](#publish-on-github).

> **WARNING: Back up the keystore and its password. Losing either means no more updates can be installed over existing installs.** Android only accepts an update signed with the same key as the installed app. Without the key, every user would have to uninstall (wiping their local data) to move to a new build. Keep at least one offline copy of `hundi-release.keystore` and its password in a password manager, separate from this Mac.

## Prerequisites

- [ ] Node `v25.5.0`+ and the project's dependencies installed (`npm ci` in `hundi-reactnative/` if `node_modules` is empty)
- [ ] JDK 17 (`openjdk version "17.0.x"`), required by the Android Gradle Plugin toolchain
- [ ] Android SDK at `ANDROID_HOME` (on this Mac: `/opt/homebrew/share/android-commandlinetools`) with the build-tools the prebuild references; `apksigner` lives in `$ANDROID_HOME/build-tools/<version>/`
- [ ] The Gradle Wrapper, so no local Gradle install is needed (`./gradlew` downloads the version pinned in `android/gradle/wrapper/gradle-wrapper.properties`)
- [ ] The release keystore and the four Gradle properties (see [Signing](#signing))

## Signing

Release builds are signed with Hundi's own **upload keystore**. They are never signed with the debug key.

| Item | Value |
|------|-------|
| Keystore file | `~/.android-keys/hundi-release.keystore` (mode `600`, outside the repo) |
| Keystore type | PKCS12 |
| Key alias | `hundi` |
| Certificate subject | `CN=Devansh Raj, O=Hundi, C=IN` |

The keystore path and passwords are read from **four Gradle properties** in `~/.gradle/gradle.properties` (mode `600`). That file is in your home folder, never in the repo:

```properties
HUNDI_UPLOAD_STORE_FILE=/Users/<you>/.android-keys/hundi-release.keystore
HUNDI_UPLOAD_STORE_PASSWORD=<keystore password>
HUNDI_UPLOAD_KEY_ALIAS=hundi
HUNDI_UPLOAD_KEY_PASSWORD=<key password>
```

A leading `~` in `HUNDI_UPLOAD_STORE_FILE` is expanded to your home folder. Command-line `-P` flags override the file (e.g. `./gradlew assembleRelease -PHUNDI_UPLOAD_STORE_FILE=...`).

### How the config reaches Gradle

`plugins/withReleaseSigning.js` uses `withAppBuildGradle` to append a fenced block (`// @generated begin hundi-release-signing` … `// @generated end hundi-release-signing`) to `android/app/build.gradle` on every prebuild. The block:

1. Declares `signingConfigs.release` from the four properties.
2. Points `buildTypes.release.signingConfig` at it. Gradle evaluates top to bottom, so this overrides the template's `signingConfigs.debug` line. The template's "Caution!" comment above that line is stale but harmless.
3. Registers a `gradle.taskGraph.whenReady` check. If a release task (`assembleRelease`, `bundleRelease`, `packageRelease`, `installRelease`, `validateSigningRelease`, `signReleaseBundle`) is about to run and a property is missing or the store file doesn't exist, the build **fails** with a message naming the missing properties.

Debug builds never trigger the check and keep signing with `android/app/debug.keystore`. Re-running prebuild replaces the fenced block instead of duplicating it.

Expected failure when the properties are absent:

```
* What went wrong:
Hundi release signing is not configured. Missing Gradle properties: HUNDI_UPLOAD_STORE_FILE, HUNDI_UPLOAD_STORE_PASSWORD, HUNDI_UPLOAD_KEY_ALIAS, HUNDI_UPLOAD_KEY_PASSWORD.
Add all four to ~/.gradle/gradle.properties (never to the repo):
  ...
Release builds never fall back to the debug key. See docs/deployment/tester-apk-build.md.
```

And when the path is wrong:

```
Hundi release signing: HUNDI_UPLOAD_STORE_FILE points to <path>, which does not exist.
Fix the path in ~/.gradle/gradle.properties or restore the keystore from your backup. See docs/deployment/tester-apk-build.md.
```

## Version Bump (do this FIRST, before every release)

Both fields live in `hundi-reactnative/app.json` and are bumped **together**:

| Field | Rule |
|-------|------|
| `expo.version` | Human version `X.Y.Z`. It must match the GitHub tag `vX.Y.Z`, and it is what the in-app update check compares against. |
| `expo.android.versionCode` | Integer, **always +1**. Android refuses to install an APK whose `versionCode` is lower than or equal to the installed one. |

`android/app/build.gradle`'s `versionCode` / `versionName` are generated from these on prebuild. Don't edit them by hand.

> `package.json`'s `"version"` (and `package-lock.json`'s root entries) isn't read by the build or the app, but keep it equal to `expo.version` so the repo has one visible version.

**Bump checklist:**

- [ ] `expo.version` → the new `X.Y.Z`
- [ ] `expo.android.versionCode` → previous + 1
- [ ] `package.json` / `package-lock.json` root `version` → the same `X.Y.Z`
- [ ] Prebuild (below), then check `grep -n "versionCode\|versionName" android/app/build.gradle` shows the new values
- [ ] Commit the bump

**Current state:** `1.0.7` / `versionCode 8`. `1.0.3` / `4` was the first build signed with the upload keystore.

## One-Command Release

After the version bump is committed, one command does the whole release:

```bash
scripts/release.sh --dry-run release-notes.md   # everything except the pushes and the GitHub Release
scripts/release.sh release-notes.md             # the real release
```

It runs these steps in order and stops at the first failure:

1. Reads `version` / `android.versionCode` from `app.json`; the tag is `v<version>`.
2. Refuses if: not on `dev`; the tree has uncommitted or untracked changes (only `design/hundi_design.pen` is ignored); the tag already exists locally or on `dev-arctik/hundi`; or the version isn't newer than the latest published release.
3. `npx tsc --noEmit` and `npm run lint -- --max-warnings 0`.
4. `npx expo prebuild --platform android --no-install`, then `./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a`.
5. `apksigner verify --print-certs`, and fails unless there is exactly one signer whose SHA-256 is the upload key's (`72e08178…e51846`).
6. `aapt2 dump badging` must show the app.json version and versionCode, and the APK must contain only `arm64-v8a` native libraries.
7. Copies the APK to `$TMPDIR/hundi-dist/vX.Y.Z/hundi-vX.Y.Z.apk` (override the folder with `HUNDI_DIST_DIR`), prints its SHA-256, and writes `release-notes.md` there: your notes plus an appended install line, the APK SHA-256 and the certificate SHA-256.
8. Real run only: `git push origin dev`, `scripts/publish-public.sh "Hundi vX.Y.Z"`, then `gh release create vX.Y.Z <apk> -R dev-arctik/hundi --target main --title "Hundi vX.Y.Z" --notes-file <generated notes> --latest`.

The script never reads the keystore password; Gradle reads it from `~/.gradle/gradle.properties` through the signing plugin. The manual steps below are what it automates, kept for troubleshooting.

## Pre-Build Checklist

```bash
cd hundi-reactnative

# 1. Typecheck and lint must be clean
npx tsc --noEmit
npm run lint

# 2. Commit the version bump and any other pending work.
#    Drizzle migrations are additive-only (see docs/tech-overview.md), so an update never destroys local data as long as no existing migration is edited or dropped.
```

## Build

```bash
cd hundi-reactnative

# Regenerate android/ from app.json + config plugins (applies the version and the signing block).
npx expo prebuild --platform android --no-install

cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

**Output APK:**
```
hundi-reactnative/android/app/build/outputs/apk/release/app-release.apk
```

Published APKs are **arm64-v8a only**. That cuts the APK from about 127 MB (all four ABIs) to about 55 MB (measured on 1.0.4). **32-bit-only phones (armeabi-v7a) and x86 devices are not supported** by published builds. The ABI is passed on the command line instead of edited in `android/gradle.properties`, so debug and emulator builds (x86_64) are unaffected and regenerating `android/` doesn't lose it.

## Verify the Signature

Confirm the APK is signed with the upload key and **not** the debug key before publishing:

```bash
BT=$ANDROID_HOME/build-tools/36.1.0   # any installed build-tools version
$BT/apksigner verify --print-certs hundi-reactnative/android/app/build/outputs/apk/release/app-release.apk
```

Expected: `Signer #1 certificate DN: CN=Devansh Raj, O=Hundi, C=IN`, and a SHA-256 digest that is **different** from the debug cert's.

Get the debug cert's SHA-256 to compare. The debug keystore's password is the public Android default `android`:

```bash
keytool -list -v -keystore hundi-reactnative/android/app/debug.keystore \
  -storepass android -alias androiddebugkey | grep SHA256
```

| Cert | SHA-256 |
|------|---------|
| Debug (`CN=Android Debug`) | `FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C` |
| Upload key (`CN=Devansh Raj, O=Hundi, C=IN`) | `72:E0:81:78:EB:F3:FD:A3:E4:31:CC:C3:D3:64:88:21:E2:78:D5:00:1E:30:3E:D1:EF:1B:82:79:81:E5:18:46` |

If the digest matches the debug cert, **do not publish**. The signing block didn't apply; re-run prebuild and check `android/app/build.gradle` for the `hundi-release-signing` block.

## Publish on GitHub

The in-app update check depends on this exact shape:

| Field | Value | Why |
|-------|-------|-----|
| Tag | `vX.Y.Z` (e.g. `v1.0.3`), equal to `expo.version` | Parsed as numeric semver; a missing `v` is tolerated, but use it |
| Release type | Published, **not** draft and **not** pre-release | `/releases/latest` ignores drafts and pre-releases |
| Asset | The APK, renamed `hundi-vX.Y.Z.apk` | The app links the first asset ending in `.apk`; without one it falls back to the release page |

```bash
cp hundi-reactnative/android/app/build/outputs/apk/release/app-release.apk /tmp/hundi-v1.0.3.apk
gh release create v1.0.3 /tmp/hundi-v1.0.3.apk \
  --repo dev-arctik/hundi --title "Hundi 1.0.3" --notes "<what changed>"
```

Within 24 h of their last check, installed apps announce "Hundi X.Y.Z is available": a badge on the bell and a card with **Update** in Notifications (on 1.0.3–1.0.5, a Home banner with **Download**, which opens the browser). Settings → **Check for updates** finds it immediately.

## Install Instructions (for users)

1. **Install the new APK directly over the old one.** Do NOT uninstall first.
2. **Never uninstall Hundi to "fix" an install problem.** Uninstalling wipes the on-device SQLite database. Export a backup first (Settings → Import & Export) if in doubt.
3. **"App not installed"** means a **signature mismatch** (see below).

### One-time switch from debug-signed builds

Builds up to and including `1.0.2` were signed with the **debug key**. `1.0.3` onwards use the upload key, so **Android will refuse to install 1.0.3 over a debug-signed 1.0.2**. Existing testers need this one-time move (or the [in-place alternative](#in-place-alternative-key-rotated-build) below):

1. In the old app: Settings → Import & Export → **Export as JSON**.
2. Uninstall the old app.
3. Install the new APK.
4. Settings → Import & Export → **Import from file**.

Every later update installs over the top normally.

### In-place alternative: key-rotated build

A 1.0.2 install can also be updated without uninstalling, using the official APK re-signed so that the debug key vouches for the upload key (APK Signature Scheme v3 rotation, Android 9+). This was verified on 2026-12-31, on an emulator and on a real Android 17 phone: 1.0.2 → 1.0.5 kept all data.

1. `apksigner rotate` creates the lineage from the debug key to the upload key. The debug key's capabilities must be `--set-installed-data true --set-permission true --set-shared-uid false --set-rollback false --set-auth false`. With permission `false`, Android refuses the update with `INSTALL_FAILED_DUPLICATE_PERMISSION`.
2. `apksigner sign --lineage … --rotation-min-sdk-version 28` signs with the debug key, then `--next-signer` with the upload key. Type the keystore password at a hidden prompt, never on the command line.
3. Send that file only to people still on 1.0.2 or older, and have them export a backup first. Don't attach it to the GitHub Release, because the app offers the first `.apk` asset. Normal releases install over it afterwards.

## Troubleshooting

| Problem | Likely Cause | Solution |
|---------|-------------|----------|
| `./gradlew assembleRelease` fails: "Hundi release signing is not configured" | One or more `HUNDI_UPLOAD_*` properties missing from `~/.gradle/gradle.properties` | Add all four (see [Signing](#signing)). There is no debug-key fallback by design. |
| Fails: "HUNDI_UPLOAD_STORE_FILE points to …, which does not exist" | Wrong path, or the keystore was moved or lost | Fix the path, or restore the keystore from your backup |
| Gradle: "keystore password was incorrect" / "Cannot recover key" | Wrong `HUNDI_UPLOAD_STORE_PASSWORD` or `HUNDI_UPLOAD_KEY_PASSWORD` | Correct the value in `~/.gradle/gradle.properties` |
| Install fails with **"App not installed"** / `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | Installed app signed with a different key (e.g. a debug-signed ≤1.0.2, or a dev build) | See [One-time switch](#one-time-switch-from-debug-signed-builds). Never tell users to uninstall without exporting first. |
| App doesn't offer an update | Tag isn't `vX.Y.Z`, the release is a draft or pre-release, its version isn't higher than the installed one, or the check ran in the last 24 h | Fix the release; use Settings → Check for updates to bypass the 24 h gate |
| Install fails with "App not installed" / `INSTALL_FAILED_NO_MATCHING_ABIS` on an old phone | The phone is 32-bit only; published APKs are arm64-only | Not supported. A local all-ABI build (`./gradlew assembleRelease` without the flag) works for that one phone. |
| `scripts/release.sh` aborts | The message names the failed check (dirty tree, tag exists, version not bumped, wrong signer, wrong ABI) | Fix that and re-run; nothing is pushed before every check passes |
| Build is tagged with the **previous** version | Bump skipped, or prebuild not re-run after the bump | Bump `app.json`, re-run prebuild, check `build.gradle` |
| Gradle can't download | No network | Retry with network access |

## Play Store TODO

Release signing with a dedicated upload key is now in place, which was the main blocker. Before a Play Store submission: build an AAB with `./gradlew bundleRelease` (same signing), enrol in Play App Signing with this upload key, and replace the placeholder URLs in `src/app/settings/about.tsx`.

## Related

- Release script: `scripts/release.sh` (uses `scripts/publish-public.sh`)
- Signing plugin: `hundi-reactnative/plugins/withReleaseSigning.js`
- App manifest / version: `hundi-reactnative/app.json`
- Update check: `hundi-reactnative/src/updates/` (`releaseCheck.ts`, `updateStore.ts`, `updateState.ts`, `apkInstaller.ts`, `useUpdateCheck.ts`, `appVersion.ts`)
- Data model / migration conventions: `docs/tech-overview.md`
