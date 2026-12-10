#!/usr/bin/env bash
# scripts/release.sh
# One-command Hundi release: checks, builds the signed arm64 APK, verifies its certificate, then pushes dev, publishes the public snapshot and creates the GitHub Release.
# The version and versionCode come from hundi-reactnative/app.json; the signing key comes from ~/.gradle/gradle.properties via the withReleaseSigning plugin, and this script never reads it.
# Usage: scripts/release.sh [--dry-run] <release-notes.md>   (--dry-run stops before any push or release; the notes file is optional with --dry-run)

set -euo pipefail

PUBLIC_REPO="dev-arctik/hundi"
# SHA-256 of the upload certificate (CN=Devansh Raj, O=Hundi, C=IN); any other signer means the wrong key and must never ship
EXPECTED_CERT_SHA256="72e08178ebf3fda3e431ccc3d3648821e278d5001e303ed1ef1b827981e51846"
# The user's own uncommitted design work, which must not block a release
IGNORED_DIRTY_PATH="design/hundi_design.pen"
RELEASE_BRANCH="dev"
# arm64-only keeps the APK small; 32-bit-only phones are not supported (see docs/deployment/tester-apk-build.md)
RELEASE_ABI="arm64-v8a"
ANDROID_HOME="${ANDROID_HOME:-/opt/homebrew/share/android-commandlinetools}"

DRY_RUN=0
NOTES_FILE=""
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    -h|--help) sed -n '2,5p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    -*) echo "Unknown option: $arg" >&2; exit 2 ;;
    *) NOTES_FILE="$arg" ;;
  esac
done

step() { printf '\n==> %s\n' "$*"; }
fail() { printf '\nRELEASE ABORTED: %s\n' "$*" >&2; exit 1; }

REPO_ROOT="$(git rev-parse --show-toplevel)"
APP_DIR="$REPO_ROOT/hundi-reactnative"
cd "$REPO_ROOT"

# --- Preconditions -----------------------------------------------------------

step "Reading the version from app.json"
VERSION="$(node -p "require('$APP_DIR/app.json').expo.version")"
VERSION_CODE="$(node -p "require('$APP_DIR/app.json').expo.android.versionCode")"
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "app.json version '$VERSION' is not X.Y.Z."
[[ "$VERSION_CODE" =~ ^[0-9]+$ ]] || fail "app.json android.versionCode '$VERSION_CODE' is not an integer."
TAG="v$VERSION"
echo "Releasing Hundi $VERSION (versionCode $VERSION_CODE) as $TAG$( ((DRY_RUN)) && echo ' [dry run]')"

if [[ -n "$NOTES_FILE" ]]; then
  [[ -s "$NOTES_FILE" ]] || fail "Release notes file '$NOTES_FILE' is missing or empty."
  NOTES_FILE="$(cd "$(dirname "$NOTES_FILE")" && pwd)/$(basename "$NOTES_FILE")"
elif ((DRY_RUN == 0)); then
  fail "A release notes file is required: scripts/release.sh <release-notes.md>"
fi

step "Checking the working tree"
[[ "$(git branch --show-current)" == "$RELEASE_BRANCH" ]] || fail "Not on '$RELEASE_BRANCH'."
DIRTY="$(git status --porcelain --untracked-files=all -- . ":(exclude)$IGNORED_DIRTY_PATH")"
[[ -z "$DIRTY" ]] || fail "The working tree has uncommitted changes (only $IGNORED_DIRTY_PATH may differ):
$DIRTY"
echo "Clean (ignoring $IGNORED_DIRTY_PATH)."

step "Checking the tag and the latest published release"
command -v gh >/dev/null || fail "The GitHub CLI (gh) is not installed."
gh auth status >/dev/null 2>&1 || fail "gh is not logged in; run 'gh auth login'."
git rev-parse -q --verify "refs/tags/$TAG" >/dev/null && fail "Tag $TAG already exists locally."
git ls-remote --exit-code --tags "https://github.com/$PUBLIC_REPO.git" "refs/tags/$TAG" >/dev/null 2>&1 && fail "Tag $TAG already exists on $PUBLIC_REPO."
LATEST_TAG="$(gh api "repos/$PUBLIC_REPO/releases/latest" --jq .tag_name 2>/dev/null || true)"
if [[ -n "$LATEST_TAG" ]]; then
  LATEST="${LATEST_TAG#v}"
  # sort -V puts the higher version last; the new one must be strictly higher than the latest release
  HIGHEST="$(printf '%s\n%s\n' "$LATEST" "$VERSION" | sort -V | tail -1)"
  [[ "$VERSION" != "$LATEST" && "$HIGHEST" == "$VERSION" ]] || fail "app.json version $VERSION is not newer than the latest release $LATEST_TAG; bump version and versionCode first."
  echo "Latest release is $LATEST_TAG; $TAG is newer."
else
  echo "No published release found on $PUBLIC_REPO; treating $TAG as the first."
fi

# --- Build -------------------------------------------------------------------

step "Typecheck and lint"
(cd "$APP_DIR" && npx tsc --noEmit) || fail "tsc failed."
(cd "$APP_DIR" && npm run --silent lint -- --max-warnings 0) || fail "Lint failed (errors or warnings)."

step "Regenerating android/ from app.json (expo prebuild)"
# android/ is generated (CNG), so prebuild carries the version, versionCode and signing plugin into Gradle
(cd "$APP_DIR" && CI=1 npx expo prebuild --platform android --no-install >/dev/null) || fail "expo prebuild failed."

step "Building the release APK ($RELEASE_ABI only)"
# Passing the ABI here keeps debug and emulator builds on the full ABI list in android/gradle.properties
(cd "$APP_DIR/android" && ./gradlew assembleRelease -PreactNativeArchitectures="$RELEASE_ABI" --console=plain -q) || fail "assembleRelease failed (if it mentions signing, see docs/deployment/tester-apk-build.md)."
APK="$APP_DIR/android/app/build/outputs/apk/release/app-release.apk"
[[ -f "$APK" ]] || fail "No APK at $APK."

# --- Verify ------------------------------------------------------------------

BUILD_TOOLS="$ANDROID_HOME/build-tools/$(ls "$ANDROID_HOME/build-tools" | sort -V | tail -1)"
[[ -x "$BUILD_TOOLS/apksigner" ]] || fail "apksigner not found under $ANDROID_HOME/build-tools."

step "Verifying the signing certificate"
CERTS="$("$BUILD_TOOLS/apksigner" verify --print-certs "$APK")" || fail "apksigner verify failed."
echo "$CERTS" | grep -E "certificate DN|certificate SHA-256"
SIGNERS="$(echo "$CERTS" | grep -c 'certificate SHA-256 digest' || true)"
[[ "$SIGNERS" == "1" ]] || fail "Expected exactly one signer, found $SIGNERS."
CERT_SHA256="$(echo "$CERTS" | sed -n 's/.*certificate SHA-256 digest: //p' | tr -d ': ' | tr 'A-F' 'a-f')"
[[ "$CERT_SHA256" == "$EXPECTED_CERT_SHA256" ]] || fail "The APK is signed by $CERT_SHA256, not the Hundi upload key $EXPECTED_CERT_SHA256."
echo "Signed by the Hundi upload key."

step "Verifying the version and ABIs inside the APK"
BADGING="$("$BUILD_TOOLS/aapt2" dump badging "$APK")"
echo "$BADGING" | grep -q "versionCode='$VERSION_CODE' versionName='$VERSION'" || fail "The APK's version doesn't match app.json ($VERSION / $VERSION_CODE): $(echo "$BADGING" | head -1)"
ABIS="$(unzip -Z1 "$APK" 'lib/*' 2>/dev/null | cut -d/ -f2 | sort -u | tr '\n' ' ')"
[[ "$ABIS" == "$RELEASE_ABI " ]] || fail "The APK contains native libraries for '$ABIS', expected only $RELEASE_ABI."
echo "versionName $VERSION, versionCode $VERSION_CODE, ABIs: $ABIS"

step "Staging the release asset"
DIST_DIR="${HUNDI_DIST_DIR:-${TMPDIR:-/tmp}/hundi-dist}/$TAG"
mkdir -p "$DIST_DIR"
ASSET="$DIST_DIR/hundi-$TAG.apk"
cp "$APK" "$ASSET"
APK_SHA256="$(shasum -a 256 "$ASSET" | cut -d' ' -f1)"
APK_SIZE="$(du -h "$ASSET" | cut -f1)"
echo "$ASSET ($APK_SIZE)"
echo "APK SHA-256: $APK_SHA256"

FINAL_NOTES="$DIST_DIR/release-notes.md"
{
  [[ -n "$NOTES_FILE" ]] && cat "$NOTES_FILE" && echo
  echo "---"
  echo
  echo "**Install:** download \`hundi-$TAG.apk\` below. It installs over any earlier Hundi signed with the same key and keeps your data. 64-bit (arm64) Android phones only."
  echo
  echo "**Verify:**"
  echo "- APK SHA-256: \`$APK_SHA256\`"
  echo "- Signing certificate SHA-256: \`$CERT_SHA256\`"
} > "$FINAL_NOTES"

# --- Publish -----------------------------------------------------------------

PUBLISH_CMDS=(
  "git push origin $RELEASE_BRANCH"
  "scripts/publish-public.sh \"Hundi $TAG\""
  "gh release create $TAG \"$ASSET\" -R $PUBLIC_REPO --target main --title \"Hundi $TAG\" --notes-file \"$FINAL_NOTES\" --latest"
)

if ((DRY_RUN)); then
  step "Dry run complete; nothing was pushed or released. A real run would now execute:"
  printf '  %s\n' "${PUBLISH_CMDS[@]}"
  echo
  echo "Release notes preview: $FINAL_NOTES"
  exit 0
fi

step "Pushing $RELEASE_BRANCH to origin"
git push origin "$RELEASE_BRANCH"

step "Publishing the public snapshot"
scripts/publish-public.sh "Hundi $TAG"

step "Creating the GitHub Release $TAG"
gh release create "$TAG" "$ASSET" -R "$PUBLIC_REPO" --target main --title "Hundi $TAG" --notes-file "$FINAL_NOTES" --latest

echo
echo "Released Hundi $TAG: https://github.com/$PUBLIC_REPO/releases/tag/$TAG"
echo "APK SHA-256: $APK_SHA256"
