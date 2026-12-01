# Flow (one-liners)

## Build + exploration (automatic)

- Branch to push: `pr/workflow` (the PR head branch).
- Open a PR from `pr/workflow` into `main` with a title starting `feat(dev): `.
- Merge that PR. Only a merged PR with that branch and title starts the build (`build-apk.yml`).
- `build-apk.yml` builds the release APK, uploads it to BrowserStack App Automate as `BStackBankLatest` and to Google Drive, and saves the handoff (app id + `.github/tc-context/feature-context.md`).
- When "Build release APK" finishes successfully, `tc-explore.yml` starts by itself, explores the app on a real device and saves manual cases to Test Management (`PR-82`, folder `61028035`).
- Slack gets a message when exploration ends.

## Slack loop (manual, from Slack)

- `/tm <instruction>`: runs `tc-revise.yml` to delete / update / add cases; Slack gets a before/after summary. Repeat until happy.
- `/automate <n>`: automates the first n not-yet-automated cases.
- `/automate all`: automates every not-yet-automated case.
- Both open a PR with the scripts in `yashcdev/Test-Companion-Demo-Vision`.

## Where the files must be

- `tc-revise.yml` and `tc-automate.yml` must be on `main` (the relay dispatches them on `main`).
- `tc-explore.yml` is also on `main` (the `workflow_run` trigger only fires from the default branch).

## Run exploration without a build

- Actions tab -> "TC Exploration" -> Run workflow, or `./scripts/run-tc-workflow.sh ci`.
