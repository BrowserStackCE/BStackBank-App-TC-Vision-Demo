#!/usr/bin/env bash
# Puts ONLY the TC pipeline files on a branch cut from main, ready for a PR to main.
# Does not carry the demo feature (Transactions screen, its tests, the tc-context requirement
# files or screenshots, discussion.txt).
#
#   ./scripts/publish-pipeline-to-main.sh              # from any branch that has the files
#   ./scripts/publish-pipeline-to-main.sh --dry-run    # show what would go, change nothing
#
# Files are taken from SOURCE_REF (default: pr/workflow). Run it from a clean checkout.
set -euo pipefail

SOURCE_REF="${SOURCE_REF:-pr/workflow}"
NEW_BRANCH="${NEW_BRANCH:-ci/tc-pr-pipeline}"
DRY=0
[ "${1:-}" = "--dry-run" ] && DRY=1

FILES=(
  ".github/workflows/tc-pr-pipeline.yml"
  ".github/tc-context/README.md"
  "scripts/tc-gate.js"
  "scripts/tc-folder-plan.js"
  "scripts/tc-folder-plan.test.js"
  "scripts/setup-secrets.sh"
  "scripts/publish-pipeline-to-main.sh"
  ".env.secrets.example"
  "docs/tc-pr-pipeline.md"
  ".gitignore"
  "README.md"
)

git rev-parse --verify --quiet "$SOURCE_REF" >/dev/null || { echo "Branch $SOURCE_REF not found"; exit 1; }
for f in "${FILES[@]}"; do
  git cat-file -e "$SOURCE_REF:$f" 2>/dev/null || { echo "Missing on $SOURCE_REF: $f (commit it there first)"; exit 1; }
done

echo "Will put these on $NEW_BRANCH (cut from origin/main):"
printf '  %s\n' "${FILES[@]}"
[ "$DRY" = 1 ] && { echo "(dry run, nothing changed)"; exit 0; }

if ! git diff --quiet || ! git diff --cached --quiet; then
  echo "You have uncommitted changes. Commit or stash them first."
  exit 1
fi

git fetch origin --prune
git checkout -B "$NEW_BRANCH" origin/main
for f in "${FILES[@]}"; do
  mkdir -p "$(dirname "$f")"
  git show "$SOURCE_REF:$f" > "$f"
done
chmod +x scripts/setup-secrets.sh scripts/publish-pipeline-to-main.sh
git add -- "${FILES[@]}"
echo
git status --short
echo
echo "Now review, then:"
echo "  git commit -m \"ci(ci): add TC PR pipeline and setup script\""
echo "  git push -u origin $NEW_BRANCH"
echo "  gh pr create --base main --title \"ci(ci): add TC PR pipeline and setup script\" --body \"Adds the Test Companion PR pipeline and scripts/setup-secrets.sh. No app changes.\""
