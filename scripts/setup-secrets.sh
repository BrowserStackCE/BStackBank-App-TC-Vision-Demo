#!/usr/bin/env bash
# Sends the values in .env.secrets to GitHub, so the TC PR pipeline can run in YOUR repo.
#
#   cp .env.secrets.example .env.secrets     # then fill it in
#   ./scripts/setup-secrets.sh               # secrets + variables -> the repo of this checkout
#   ./scripts/setup-secrets.sh --repo you/your-fork --file path/to/file
#   ./scripts/setup-secrets.sh --dry-run     # show what would be set, send nothing
#
# Needs the GitHub CLI signed in once (`gh auth login`); there is no token to copy around.
# Secret values are never printed. .env.secrets is git-ignored.
set -euo pipefail

FILE=".env.secrets"
REPO=""
DRY=0
while [ $# -gt 0 ]; do
  case "$1" in
    --repo) REPO="${2:?--repo needs owner/name}"; shift 2 ;;
    --file) FILE="${2:?--file needs a path}"; shift 2 ;;
    --dry-run) DRY=1; shift ;;
    -h|--help) sed -n '2,10p' "$0"; exit 0 ;;
    *) echo "Unknown option: $1"; exit 1 ;;
  esac
done

# Which names are secrets (hidden in GitHub) and which are plain variables.
SECRETS="BROWSERSTACK_USERNAME BROWSERSTACK_ACCESS_KEY EXPO_PUBLIC_API_URL EXPO_PUBLIC_STRIPE_PK EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET"
VARIABLES="TM_PROJECT TM_FOLDER_ID TM_PROJECT_NUM TM_FOLDER_NAME"
REQUIRED="BROWSERSTACK_USERNAME BROWSERSTACK_ACCESS_KEY TM_PROJECT TM_FOLDER_ID EXPO_PUBLIC_API_URL"

command -v gh >/dev/null || { echo "The GitHub CLI (gh) is required: https://cli.github.com"; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "Not signed in. Run: gh auth login"; exit 1; }
[ -f "$FILE" ] || { echo "$FILE not found. Run: cp .env.secrets.example $FILE  and fill it in."; exit 1; }

# The file is data, not code: read KEY=VALUE lines, never `source` it.
value_of() {
  local line
  line="$(grep -E "^[[:space:]]*$1=" "$FILE" | tail -1 || true)"
  line="${line#*=}"
  line="${line%$'\r'}"
  if [[ "$line" == \"*\" ]]; then line="${line#\"}"; line="${line%\"}"; fi
  if [[ "$line" == \'*\' ]]; then line="${line#\'}"; line="${line%\'}"; fi
  printf '%s' "$line"
}

if [ -z "$REPO" ]; then
  REPO="$(gh repo view --json nameWithOwner --jq .nameWithOwner 2>/dev/null || true)"
fi
[ -n "$REPO" ] || { echo "Could not tell which repo to use. Pass --repo owner/name."; exit 1; }

MISSING=""
for NAME in $REQUIRED; do
  [ -n "$(value_of "$NAME")" ] || MISSING="$MISSING $NAME"
done
if [ -n "$MISSING" ]; then
  echo "Fill these in $FILE first:$MISSING"
  exit 1
fi

echo "Repository: $REPO"
[ "$DRY" = 1 ] && echo "(dry run: nothing is sent)"

for NAME in $SECRETS; do
  VAL="$(value_of "$NAME")"
  if [ -z "$VAL" ]; then echo "  skip secret   $NAME (empty)"; continue; fi
  if [ "$DRY" = 1 ]; then echo "  would set secret   $NAME"; continue; fi
  printf '%s' "$VAL" | gh secret set "$NAME" --repo "$REPO" >/dev/null
  echo "  set secret    $NAME"
done

for NAME in $VARIABLES; do
  VAL="$(value_of "$NAME")"
  if [ -z "$VAL" ]; then echo "  skip variable $NAME (empty)"; continue; fi
  if [ "$DRY" = 1 ]; then echo "  would set variable $NAME=$VAL"; continue; fi
  printf '%s' "$VAL" | gh variable set "$NAME" --repo "$REPO" >/dev/null
  echo "  set variable  $NAME=$VAL"
done

# Optional Google Drive upload (used by the manual "Build release APK" workflow only).
for NAME in GDRIVE_FOLDER_ID GDRIVE_SERVICE_ACCOUNT_JSON; do
  VAL="$(value_of "$NAME")"
  [ -n "$VAL" ] || continue
  if [ "$DRY" = 1 ]; then echo "  would set secret   $NAME"; continue; fi
  printf '%s' "$VAL" | gh secret set "$NAME" --repo "$REPO" >/dev/null
  echo "  set secret    $NAME"
done

echo "Done. Open a PR and the TC PR pipeline will use these."
