#!/usr/bin/env bash
# Usage: ./scripts/make-pr.sh "type(scope): message"      e.g. "feat(app): add card freeze"
# Commits your current changes to branch pr/workflow with that title and opens a PR to main.
# The title must be a Conventional Commit (see scripts/check-commit-title.js).
# Safe to run repeatedly: pr/workflow is always rebuilt from the latest origin/main,
# so leftovers from previously merged PRs never conflict.
set -euo pipefail

BRANCH="pr/workflow"
BASE="main"
TITLE="${*:-}"
if [ -z "$TITLE" ]; then
  read -r -p "Commit title (type(scope): message): " TITLE
fi
[ -z "$TITLE" ] && { echo "Commit title required"; exit 1; }

command -v gh >/dev/null || { echo "gh CLI required"; exit 1; }
command -v node >/dev/null || { echo "node required"; exit 1; }
node "$(dirname "$0")/check-commit-title.js" "$TITLE"

git fetch origin --prune

# If an OPEN PR already exists for this branch, just add the commit to it.
OPEN_PR=""
if gh pr list --head "$BRANCH" --state open --json url -q '.[0].url' 2>/dev/null | grep -q http; then
  OPEN_PR=$(gh pr list --head "$BRANCH" --state open --json url -q '.[0].url')
fi

if [ -n "$OPEN_PR" ]; then
  # Continue the existing open PR
  CUR=$(git rev-parse --abbrev-ref HEAD)
  [ "$CUR" != "$BRANCH" ] && git checkout "$BRANCH"
  git add -A
  git diff --cached --quiet || git commit -m "$TITLE"
  git push origin "$BRANCH"
  echo "Open PR updated: $OPEN_PR"
  exit 0
fi

# No open PR: carry current changes onto a fresh branch cut from the latest origin/main.
git add -A
STASHED=0
if ! git diff --cached --quiet; then
  git stash push -q -m "make-pr-wip"
  STASHED=1
fi

git checkout -B "$BRANCH" "origin/$BASE"

if [ "$STASHED" = 1 ]; then
  git stash pop -q || { echo "Conflict applying your changes onto latest $BASE. Resolve, then re-run."; exit 1; }
fi

git add -A
if git diff --cached --quiet; then
  echo "No changes to commit (nothing differs from origin/$BASE)."
  exit 1
fi
git commit -m "$TITLE"

# Branch is rebuilt from main each time, so a force push is intended (only this branch).
git push -u --force-with-lease origin "$BRANCH"

gh pr create --base "$BASE" --head "$BRANCH" --title "$TITLE" --body "$TITLE"
