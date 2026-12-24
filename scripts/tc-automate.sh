#!/usr/bin/env bash
# Automate the approved TC cases in the suite repo, verify on BrowserStack (max N retries),
# then open a PR on the suite repo. Called by the `automate` job of tc-pr-pipeline.yml.
#
# Needs in the environment: SUITE_REPO (owner/name), SUITE_DIR (checkout path), PR_NUMBER,
# BS_URL (bs:// app id of the PR build), TM_PROJECT, TM_FOLDER_ID, GH_TOKEN (the suite repo
# token), BROWSERSTACK_USERNAME / BROWSERSTACK_ACCESS_KEY, MAX_RETRIES (default 5).
# Outputs (to $GITHUB_OUTPUT when set): result=passed|failed|nothing, suite_pr_url.
set -uo pipefail

MAX_RETRIES="${MAX_RETRIES:-5}"
BRANCH="tc/auto-pr-${PR_NUMBER}"
OUT="${GITHUB_OUTPUT:-/dev/null}"
mkdir -p tc-work
cd "$SUITE_DIR"
git config user.name "tc-automation"
git config user.email "tc-automation@users.noreply.github.com"
git checkout -B "$BRANCH"

# Cases already automated = TC-ids present as @TC-<id> tags in the feature files.
AUTOMATED="$(grep -rhoE '@TC-[0-9]+' src/test/resources/features | sort -u | tr '\n' ' ')"
echo "Already automated: ${AUTOMATED:-none}"

PROMPT="You are automating test cases for the BStack Bank Android app in this Java / Cucumber / TestNG / Appium suite (current directory). Follow the existing structure: feature files in src/test/resources/features, steps in src/test/java/com/testcompanion/stepdefinitions, page objects in pages/. Reuse existing steps and page objects; add new ones only when needed.
Source of truth: ../tc-work/pr.diff, ../tc-work/pr-description.md and ../tc-work/context/* (the app change and its requirements), the new cases saved in Test Management project ${TM_PROJECT} folder ${TM_FOLDER_ID} (read them with tc tm cases), and the app build ${BS_URL} (explore it on a device to get real locators).
Already automated (tagged @TC-<id> on the scenario): ${AUTOMATED:-none}.
1. NEW cases (in Test Management but not tagged yet): add one scenario each. Tag it @TC-<id> and put the id at the end of the scenario name like the existing ones (for example 'Scenario: ... TC-1500'), so CucumberTest links the run to the case.
2. CHANGED cases (the Test Management steps no longer match the scenario because of the PR): update the scenario, step definitions and page objects. Keep the tag.
3. Do not remove or weaken assertions of untouched scenarios. Do not hardcode credentials. Never use sleeps; use explicit waits. Keep Percy snapshot steps where the existing scenarios have them.
4. Write the list of tags you added or changed, one per line (for example @TC-1500), to ../tc-work/changed-tags.txt.
5. Do not open .env, .npmrc or credential-style files. Do not run git commit or push; the pipeline does that."

echo "=== Automate ==="
tc app generate --app "$BS_URL" --auto-grant-permissions --yolo --json "$PROMPT" 2>&1 | tee ../tc-work/automate.log
TASK_ID="$(tc history list --json | node -p 'JSON.parse(require("fs").readFileSync(0,"utf8"))[0].id')"

if [ ! -s ../tc-work/changed-tags.txt ]; then
  echo "No new or changed cases to automate."
  echo "result=nothing" >> "$OUT"
  exit 0
fi
TAGS="$(paste -sd' ' ../tc-work/changed-tags.txt | sed 's/ / or /g')"
echo "Feature tags: $TAGS"

run_mvn() { # $1 = tag expression ("" = all), $2 = label
  local tag_arg=""
  [ -n "$1" ] && tag_arg="-Dcucumber.filter.tags=$1"
  sed -i.bak -E "s#^app: .*#app: ${BS_URL}#" browserstack.yml && rm -f browserstack.yml.bak
  BUILD_NUMBER="${GITHUB_RUN_NUMBER:-0}-$2" mvn -B clean test -DskipApiTests=true -Dpercy=false $tag_arg 2>&1 | tee "../tc-work/run-$2.log"
  return "${PIPESTATUS[0]}"
}

passed=0
for attempt in $(seq 1 "$MAX_RETRIES"); do
  echo "=== Feature run, attempt $attempt/$MAX_RETRIES ==="
  if run_mvn "$TAGS" "feature-$attempt"; then passed=1; break; fi
  [ "$attempt" -eq "$MAX_RETRIES" ] && break
  LOG_TAIL="$(grep -E 'ERROR|FAIL|Exception|expected|NoSuchElement|AssertionError' "../tc-work/run-feature-$attempt.log" | head -40)"
  tc resume "$TASK_ID" "The BrowserStack run of ${TAGS} failed (attempt ${attempt}/${MAX_RETRIES}). Fix the scenarios, step definitions or page objects, using the real app screens (re-explore ${BS_URL} if a locator is wrong). Never weaken or delete an assertion to make it pass. Errors:
${LOG_TAIL}" --yolo --json 2>&1 | tee "../tc-work/fix-$attempt.log"
done

if [ "$passed" -ne 1 ]; then
  echo "result=failed" >> "$OUT"
  echo "Feature run still failing after $MAX_RETRIES attempts."
  exit 0
fi

# Whole suite: functional run on the PR build. Percy diffs are allowed to differ (approved by a human),
# so only the functional device run decides here; the suite PR's own CI runs the Percy gate.
for attempt in $(seq 1 "$MAX_RETRIES"); do
  echo "=== Full suite run, attempt $attempt/$MAX_RETRIES ==="
  if run_mvn "" "suite-$attempt"; then passed=2; break; fi
  [ "$attempt" -eq "$MAX_RETRIES" ] && break
  LOG_TAIL="$(grep -E 'ERROR|FAIL|Exception|expected|NoSuchElement|AssertionError' "../tc-work/run-suite-$attempt.log" | head -40)"
  tc resume "$TASK_ID" "The full-suite run failed (attempt ${attempt}/${MAX_RETRIES}) after your changes. Fix what your changes broke (an existing scenario, step or page object); if an existing case no longer matches the app because of the PR, update it. Never weaken or delete an assertion. Errors:
${LOG_TAIL}" --yolo --json 2>&1 | tee "../tc-work/fix-suite-$attempt.log"
done

if [ "$passed" -ne 2 ]; then
  echo "result=failed" >> "$OUT"
  echo "Full-suite run still failing after $MAX_RETRIES attempts."
  exit 0
fi

# Restore the pinned app line: the suite PR carries the code, the PR build id goes in the PR body.
git checkout -- browserstack.yml || true
git add -A
git diff --cached --quiet && { echo "result=nothing" >> "$OUT"; exit 0; }
git commit -m "test(suite): automate cases for app PR #${PR_NUMBER}"
git push --force origin "$BRANCH"

BODY="Automated by the TC PR pipeline for app PR #${PR_NUMBER}.

BS_APP_ID: ${BS_URL}

Tags added or changed: ${TAGS//_or_/, }
Both the feature run and the full functional suite passed on BrowserStack against the PR build. The Percy gate runs in this PR's CI."
EXISTING="$(gh pr list --repo "$SUITE_REPO" --head "$BRANCH" --state open --json url -q '.[0].url' 2>/dev/null || true)"
if [ -n "$EXISTING" ]; then
  gh pr edit "$EXISTING" --repo "$SUITE_REPO" --body "$BODY"
  PR_URL="$EXISTING"
else
  PR_URL="$(gh pr create --repo "$SUITE_REPO" --base main --head "$BRANCH" --title "test(suite): automate cases for app PR #${PR_NUMBER}" --body "$BODY")"
fi
echo "Suite PR: $PR_URL"
{ echo "result=passed"; echo "suite_pr_url=$PR_URL"; } >> "$OUT"
