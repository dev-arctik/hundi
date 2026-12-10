#!/usr/bin/env bash
# scripts/publish-public.sh
# Publishes a snapshot of the committed `dev` branch to the public repo (dev-arctik/hundi).
# The public repo has its own short history on the local `public` branch: each run adds ONE commit with dev's tree, minus the paths in .publicignore.
# The private history never leaves this machine. Usage: scripts/publish-public.sh "Hundi v1.0.3"

set -euo pipefail

MESSAGE="${1:?usage: scripts/publish-public.sh \"<commit message>\"}"
SOURCE_REF="dev"
PUBLIC_BRANCH="public"
PUBLIC_REMOTE="public"
PUBLIC_URL="https://github.com/dev-arctik/hundi.git"
# GitHub's noreply address, so the public commits don't expose a personal email
AUTHOR_NAME="Devansh Raj"
AUTHOR_EMAIL="82459345+dev-arctik@users.noreply.github.com"

REPO_ROOT="$(git rev-parse --show-toplevel)"
cd "$REPO_ROOT"

git remote get-url "$PUBLIC_REMOTE" >/dev/null 2>&1 || git remote add "$PUBLIC_REMOTE" "$PUBLIC_URL"

WORKTREE="$(mktemp -d)/hundi-public"
cleanup() { git worktree remove --force "$WORKTREE" >/dev/null 2>&1 || true; }
trap cleanup EXIT

if git show-ref --verify --quiet "refs/heads/$PUBLIC_BRANCH"; then
  git worktree add --quiet "$WORKTREE" "$PUBLIC_BRANCH"
else
  git worktree add --quiet --orphan -b "$PUBLIC_BRANCH" "$WORKTREE"
fi

cd "$WORKTREE"
# Replace the whole tree with dev's committed tree (handles deletions too)
git rm -rqf --ignore-unmatch . >/dev/null
git checkout "$SOURCE_REF" -- .

# Drop private paths listed in .publicignore (comments and blank lines skipped)
while IFS= read -r path; do
  [[ -z "$path" || "$path" == \#* ]] && continue
  git rm -rqf --ignore-unmatch -- "$path" >/dev/null
done < .publicignore

if git diff --cached --quiet && git rev-parse --verify --quiet HEAD >/dev/null; then
  echo "Nothing changed since the last public snapshot."
  exit 0
fi

git -c user.name="$AUTHOR_NAME" -c user.email="$AUTHOR_EMAIL" commit --quiet -m "$MESSAGE"
echo "Public snapshot committed on '$PUBLIC_BRANCH':"
git log --oneline -1

if [[ "${NO_PUSH:-0}" == "1" ]]; then
  echo "NO_PUSH=1 set; not pushing."
  exit 0
fi
git push "$PUBLIC_REMOTE" "$PUBLIC_BRANCH:main"
