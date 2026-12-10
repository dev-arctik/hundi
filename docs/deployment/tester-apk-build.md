# Deployment: Tester APK Build

**Last Updated:** 2026-07-05
**Status:** Active
**Type:** Infrastructure Setup
**Environment(s):** Development (tester sideload only — not Play Store)

---

## Overview

This is the runbook for building a release APK of Hundi and handing it to a tester for sideload install. Hundi has **no EAS project** (`hundi-reactnative/eas.json` does not exist) — `android/` is a **local prebuild** (output of `npx expo prebuild`, **gitignored** via `hundi-reactnative/.gitignore:43` `/android`), so the canonical path is a local Gradle build, not `eas build`. Because `android/` is not tracked, anything hand-edited inside it (e.g. `build.gradle` versions) is reset if the prebuild is ever regenerated — which is why `app.json` carries the authoritative version fields (see Version Bump).

Use this doc every time you need to cut a new tester build. It is NOT a Play Store publishing guide — see `## Play Store TODO` below for the hard blocker that must be resolved before any store release.

## Prerequisites

- [ ] Node `v25.5.0`+ and the project's dependencies installed (`hundi-reactnative/package.json`)
- [ ] JDK 17 (verified locally: `openjdk version "17.0.18"`) — required by the Android Gradle Plugin toolchain
- [ ] Android SDK installed with the platform/build-tools versions referenced by `hundi-reactnative/android/build.gradle` (`compileSdkVersion`, `buildToolsVersion`, `minSdkVersion`, `targetSdkVersion` — all pulled from `rootProject.ext`, set by the Expo/RN Gradle plugin)
- [ ] Gradle Wrapper — no local Gradle install needed, `./gradlew` downloads Gradle `9.3.1` per `hundi-reactnative/android/gradle/wrapper/gradle-wrapper.properties:4` (`distributionUrl=...gradle-9.3.1-bin.zip`)
- [ ] `hundi-reactnative/android/app/debug.keystore` present locally (NOT committed — `android/` is gitignored). It's the standard RN/Expo template debug keystore that `expo prebuild` writes, so a regenerated prebuild normally reproduces the same signature — but treat it as unverified until proven
- [ ] **Same machine every time** — safest rule: build on the machine (and `android/` folder) that produced the tester's current install. If the signature ever mismatches, see `## Troubleshooting`

## Version Bump (do this FIRST, before every build)

Two files must be bumped **together** and kept in sync:

| File | Field | Notes |
|------|-------|-------|
| `hundi-reactnative/app.json` | `expo.version` (human string) | **Source of truth** (tracked in git) |
| `hundi-reactnative/app.json` | `expo.android.versionCode` (integer, always +1) | **Source of truth** (tracked in git) — survives a prebuild regen |
| `hundi-reactnative/android/app/build.gradle` | `versionCode` / `versionName` (~lines 95-96) | What Gradle actually reads — **untracked** (gitignored). Keep in sync with `app.json` by hand, or regenerate via `npx expo prebuild -p android` |

> `package.json`'s own `"version"` field (`hundi-reactnative/package.json:4`, currently `"1.0.0"`) is **not** part of Android's version identity and is not read by the Gradle build — don't bother syncing it as part of this procedure.

**Current state (as of this build):**
- `versionCode 2` / `versionName "1.0.1"` in `build.gradle:95-96` (local, untracked)
- `"version": "1.0.1"` + `"android": { "versionCode": 2 }` in `app.json` (tracked)
- Previous tester build was `2026-07-03`; this bump (`1(1.0.0) → 2(1.0.1)`) is for the `2026-07-05` build.

`versionCode` **must strictly increase** every build — Android will refuse to install an APK with a `versionCode` lower than or equal to what's already on the tester's device (this is what makes "install over the old APK" work at all).

## Pre-Build Checklist

Run these before invoking Gradle:

```bash
cd hundi-reactnative

# 1. Typecheck must be clean
npx tsc --noEmit

# 2. Commit the version bump + any other pending work.
#    (Drizzle migrations are additive-only — see docs/tech-overview.md — so a
#    tester update never destroys existing local data as long as you don't
#    hand-edit or drop an existing migration file.)
git add -A
git commit -m "chore: bump version to 1.0.1 (versionCode 2) for tester build"
```

## Build Command

```bash
cd hundi-reactnative/android
./gradlew assembleRelease
```

This invokes the `release` build type defined in `hundi-reactnative/android/app/build.gradle:112-122`. No `eas build`, no cloud step — everything runs on this machine.

**Output APK:**
```
hundi-reactnative/android/app/build/outputs/apk/release/app-release.apk
```

## Signing

The `release` build type is **currently signed with the debug keystore**, not a real release keystore:

```gradle
// hundi-reactnative/android/app/build.gradle:100-107
signingConfigs {
    debug {
        storeFile file('debug.keystore')
        storePassword 'android'
        keyAlias 'androiddebugkey'
        keyPassword 'android'
    }
}
// hundi-reactnative/android/app/build.gradle:112-115
release {
    // Caution! In production, you need to generate your own keystore file.
    // see https://reactnative.dev/docs/signed-apk-android.
    signingConfig signingConfigs.debug
    ...
}
```

This is **fine for tester sideloads** — it's a private handoff, not a store submission. It is a **HARD BLOCKER for Play Store**: Google Play requires (and the codebase's own comment at `build.gradle:113-114` flags) a dedicated, non-debug upload keystore before any store release. See `## Play Store TODO`.

## Verify (optional — local device check)

If you have a device/emulator connected before handing off the APK:

```bash
adb install -r hundi-reactnative/android/app/build/outputs/apk/release/app-release.apk
```

`-r` reinstalls over any existing install (same behavior the tester needs — see below). If this succeeds locally, the signature is consistent with whatever was last installed on that device.

## Tester Install Instructions

Send the tester `app-release.apk` (app id `com.hundi.app`) directly (sideload — no store, no EAS build link).

**Give the tester these exact rules, every time:**

1. **Install the new APK directly over the old one.** Do NOT uninstall the previous version first.
2. **Never uninstall Hundi to "fix" an install problem.** Uninstalling wipes the on-device SQLite database — all their entries, buckets, and history are gone permanently. There is no backup/restore yet.
3. If Android shows **"App not installed"**, this means a **signature mismatch** — the APK was signed with a different keystore than the one currently on their device. This is NOT solved by uninstalling. See `## Troubleshooting`.

## Troubleshooting

| Problem | Likely Cause | Solution |
|---------|-------------|----------|
| `adb install` / device install fails with **"App not installed"** or **"INSTALL_FAILED_UPDATE_INCOMPATIBLE"** | Signature mismatch — this APK was built with a different `debug.keystore` than the one currently installed on the device (e.g. built on a different machine, or `android/app/debug.keystore` was regenerated/replaced) | Rebuild on the **same machine** using the **same** `hundi-reactnative/android/app/debug.keystore` that produced the tester's currently-installed build. Do NOT tell the tester to uninstall — that path destroys their local data. If the keystore is genuinely lost, the tester's only recovery is uninstall + fresh install (data loss), so treat "keystore lost" as a serious incident, not routine. |
| Tester reports the app looks like it "reset" after an update | The tester uninstalled before reinstalling (violates the golden rule above), or a Drizzle migration was non-additive (dropped/altered a column instead of adding) | Confirm with the tester what they did. Audit the newest migration file for destructive changes — migrations must be additive-only per project convention. |
| Local build succeeds but produces a build tagged with the **previous** version | `versionCode`/`versionName` bump was skipped, or Gradle used a stale/cached build | Re-check `build.gradle:95-96` and `app.json:5` were actually bumped and saved before running `./gradlew assembleRelease`; run `./gradlew clean assembleRelease` if in doubt. |
| `./gradlew assembleRelease` fails to download Gradle | No network access, or Gradle Wrapper distribution URL unreachable | Check `hundi-reactnative/android/gradle/wrapper/gradle-wrapper.properties:4` still points to a live `gradle-9.3.1-bin.zip` URL; retry with network access. |

## Play Store TODO (do not skip before any store submission)

The release build type signs with the **debug keystore** (`android/app/debug.keystore`, `storePassword`/`keyPassword` both literally `'android'`, alias `'androiddebugkey'` — see `build.gradle:100-115`). This is:

- Acceptable for tester sideloads (current use case, this doc)
- **Not acceptable for Google Play** — Play requires app signing with a dedicated upload key, and shipping the well-known Android debug keystore credentials would also be a security embarrassment (they're the same default credentials on every Android dev machine)

**Before the first Play Store submission:**
1. Generate a real upload keystore (`keytool -genkeypair -v -keystore <upload-name>.keystore -alias <alias> -keyalg RSA -keysize 2048 -validity 10000`)
2. Store its passwords in `gradle.properties`/environment variables — never hardcoded in `build.gradle` (never commit the keystore file or its passwords to the repo)
3. Add a `release` `signingConfig` in `hundi-reactnative/android/app/build.gradle` that reads from those properties instead of `signingConfigs.debug`
4. Re-point `buildTypes.release.signingConfig` at the new config

This is tracked as an open item — no ticket exists yet in `docs/issues/` or `docs/planning/`; create one when store submission work actually starts.

## Related

- Build config: `hundi-reactnative/android/app/build.gradle`
- App manifest: `hundi-reactnative/app.json`
- Gradle wrapper: `hundi-reactnative/android/gradle/wrapper/gradle-wrapper.properties`
- Data model / migration conventions: `docs/tech-overview.md`
