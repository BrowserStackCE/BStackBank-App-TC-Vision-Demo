#!/usr/bin/env bash
# Copies everything that is NOT the demo feature from pr/workflow onto main
# (README, workflows, scripts, docs, ...). The Transactions person filter never goes to main.
#
#   bash scripts/sync-to-main.sh             # dry run: lists what would change, changes nothing
#   bash scripts/sync-to-main.sh --apply     # puts the changes on main, commits and pushes
#
# Run it from a clean checkout of pr/workflow with everything committed and pushed.
# Afterwards run: bash scripts/check-feature-not-on-main.sh
set -euo pipefail

SOURCE_BRANCH="${SOURCE_BRANCH:-pr/workflow}"
TARGET_BRANCH="${TARGET_BRANCH:-main}"
MESSAGE="${MESSAGE:-chore(repo): sync non-feature changes from $SOURCE_BRANCH}"
APPLY=0
[ "${1:-}" = "--apply" ] && APPLY=1

# The feature: these paths are never copied to main. Keep in sync with check-feature-not-on-main.sh.
FEATURE_PATHS=(
  "frontend/app/(banking)/transactions.tsx"
  "frontend/utils/transaction-filters.ts"
  "frontend/__tests__/transaction-filters.test.ts"
  ".github/tc-context/"
)
# Files that exist on pr/workflow only as demo input and never belong on main.
is_feature() {
  local f="$1" p
  for p in "${FEATURE_PATHS[@]}"; do
    case "$p" in
      */) [[ "$f" == "$p"* ]] && [ "$f" != ".github/tc-context/README.md" ] && return 0 ;;
      *)  [ "$f" = "$p" ] && return 0 ;;
    esac
  done
  return 1
}

git fetch origin --quiet
git rev-parse --verify --quiet "origin/$SOURCE_BRANCH" >/dev/null || { echo "origin/$SOURCE_BRANCH not found."; exit 1; }

# Uncommitted or unpushed work would be missing from the sync, so stop early.
if [ -n "$(git status --porcelain)" ]; then
  echo "You have uncommitted changes. Commit them on $SOURCE_BRANCH and push first."; exit 1
fi
if [ "$(git rev-parse HEAD)" != "$(git rev-parse "origin/$SOURCE_BRANCH")" ] && [ "$(git branch --show-current)" = "$SOURCE_BRANCH" ]; then
  echo "$SOURCE_BRANCH is not pushed (local differs from origin). Push it first."; exit 1
fi

COPY=(); REMOVE=(); SKIPPED=()
while IFS=$'\t' read -r status path; do
  [ -n "$path" ] || continue
  if is_feature "$path"; then SKIPPED+=("$path"); continue; fi
  case "$status" in
    D) REMOVE+=("$path") ;;
    *) COPY+=("$path") ;;
  esac
done < <(git diff --name-status --no-renames "origin/$TARGET_BRANCH" "origin/$SOURCE_BRANCH")

echo "Sync origin/$SOURCE_BRANCH -> $TARGET_BRANCH (feature files are skipped)"
echo
echo "Copy to $TARGET_BRANCH (${#COPY[@]}):";   [ ${#COPY[@]} -gt 0 ]    && printf '  %s\n' "${COPY[@]}"    || echo "  none"
echo "Delete on $TARGET_BRANCH (${#REMOVE[@]}):"; [ ${#REMOVE[@]} -gt 0 ] && printf '  %s\n' "${REMOVE[@]}" || echo "  none"
echo "Skipped, feature (${#SKIPPED[@]}):";     [ ${#SKIPPED[@]} -gt 0 ] && printf '  %s\n' "${SKIPPED[@]}" || echo "  none"
echo

if [ $(( ${#COPY[@]} + ${#REMOVE[@]} )) -eq 0 ]; then echo "Nothing to sync: $TARGET_BRANCH already has everything but the feature."; exit 0; fi
if [ "$APPLY" = 0 ]; then echo "(dry run, nothing changed. Add --apply to do it.)"; exit 0; fi

START="$(git branch --show-current)"
git checkout "$TARGET_BRANCH"
git pull --ff-only origin "$TARGET_BRANCH"
for f in "${COPY[@]}"; do git checkout "origin/$SOURCE_BRANCH" -- "$f"; done
for f in "${REMOVE[@]}"; do git rm -q --ignore-unmatch -- "$f"; done
git commit -m "$MESSAGE"
git push origin "$TARGET_BRANCH"
git checkout "$START"
echo
echo "Done. Now run: bash scripts/check-feature-not-on-main.sh"
