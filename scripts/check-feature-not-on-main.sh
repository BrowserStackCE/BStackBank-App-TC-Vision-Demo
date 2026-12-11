#!/usr/bin/env bash
# Checks that the demo feature (Transactions person filter) that lives on pr/workflow
# is NOT on main. Read-only: it only fetches and reads git.
#
#   ./scripts/check-feature-not-on-main.sh
#
# Exit code 0 = main is clean, 1 = the feature is on main.
set -uo pipefail

MAIN_REF="${MAIN_REF:-origin/main}"

# Files that exist only because of the feature.
FEATURE_FILES=(
  "frontend/utils/transaction-filters.ts"
  "frontend/__tests__/transaction-filters.test.ts"
  ".github/tc-context/transactions-person-filter-requirements.md"
)
# File that exists on main too, but must not use the feature's code.
SCREEN="frontend/app/(banking)/transactions.tsx"

git fetch origin --quiet || { echo "Could not fetch origin."; exit 1; }
git rev-parse --verify --quiet "$MAIN_REF" >/dev/null || { echo "$MAIN_REF not found."; exit 1; }

FAIL=0
echo "Checking $MAIN_REF ($(git rev-parse --short "$MAIN_REF"))"

for f in "${FEATURE_FILES[@]}"; do
  if git cat-file -e "$MAIN_REF:$f" 2>/dev/null; then
    echo "  FAIL  $f is on main"; FAIL=1
  else
    echo "  ok    $f is not on main"
  fi
done

if git show "$MAIN_REF:$SCREEN" 2>/dev/null | grep -q "transaction-filters"; then
  echo "  FAIL  $SCREEN uses the feature code on main"; FAIL=1
else
  echo "  ok    $SCREEN does not use the feature code on main"
fi

# No commit that touched the feature files may be in main's history (covers a merge
# that was later reverted, where the files are gone but the commits are not).
if [ -n "$(git log "$MAIN_REF" --oneline -1 -- "${FEATURE_FILES[@]}")" ]; then
  echo "  FAIL  main's history has commits that touched the feature files:"
  git log "$MAIN_REF" --oneline -3 -- "${FEATURE_FILES[@]}" | sed 's/^/          /'
  FAIL=1
else
  echo "  ok    no commit in main's history touched the feature files"
fi

echo
if [ "$FAIL" = 0 ]; then echo "PASS: the feature is not on main."; else echo "FAIL: the feature is on main."; fi
exit "$FAIL"
