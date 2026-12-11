# BrowserStack Bank

A demo banking app (Expo Android app + Express API) wired to a GitHub pipeline that uses **Test Companion** to turn every PR into reviewed test cases in Test Management.
Open a PR, the pipeline explores the new build on a real device, and you approve the cases from a PR comment.

## Table of contents

1. [How to use it](#how-to-use-it)
   - [1. Clone it](#1-clone-it)
   - [2. Know the branches](#2-know-the-branches)
   - [3. Trigger the PR pipeline](#3-trigger-the-pr-pipeline)
   - [4. What happens after you trigger it](#4-what-happens-after-you-trigger-it)
   - [5. Review the cases from the PR comment](#5-review-the-cases-from-the-pr-comment)
   - [6. Run it again](#6-run-it-again)
2. [Internals](#internals)
   - [Repo layout](#repo-layout)
   - [Workflows](#workflows)
   - [The TC PR pipeline step by step](#the-tc-pr-pipeline-step-by-step)
   - [Test Management folders](#test-management-folders)
   - [Secrets and variables](#secrets-and-variables)
   - [Rules for the agent](#rules-for-the-agent)
   - [Build release APK and post-deployment checks](#build-release-apk-and-post-deployment-checks)

---

## How to use it

### 1. Clone it

- Clone this repo. The secrets and variables are already set on it, so there is nothing else to configure.
- Install the [GitHub CLI](https://cli.github.com) and sign in once: `gh auth login`. `make-pr.sh` uses it to open the PR.

### 2. Know the branches

- **`main`**: the production code plus the pipeline itself (workflows, scripts, docs). No demo feature lives here.
- **`pr/workflow`**: `main` plus one extra feature (the Transactions person filter), its tests and the requirement files in `.github/tc-context/`. This is the branch you open the PR from. It is never merged, so it stays exactly as it is and the PR can be made again and again.

### 3. Trigger the PR pipeline

- `git checkout pr/workflow`.
- Run `./scripts/make-pr.sh "feat(app): what you changed"`. The title must be `type(scope): message`.
- The PR opens to `main` and the checks and the pipeline start by themselves.

### 4. What happens after you trigger it

- The checks run (PR title, Backend CI, Mobile CI).
- The pipeline builds the release APK and uploads it to BrowserStack as `BStackBankPR<n>`.
- Test Companion reads the PR diff, the PR text and `.github/tc-context/`.
- It explores the new build on a real device.
- It prepares new test cases and updates to existing cases that the PR made wrong.
- Nothing is saved to Test Management yet; the cases wait for you.

### 5. Review the cases from the PR comment

The pipeline posts the **new cases** and the **proposed updates to existing cases** (the diff) as a comment on the PR. Reply on the PR (write access needed):

- `/tc approve`: save the new cases and apply the updates in Test Management.
- `/tc revise <what to change>`: the same agent changes the cases and posts again (up to 5 rounds).
- `/tc reject`: stop, nothing is written.
- No reply within 120 minutes ends the run with nothing written.

### 6. Run it again

The code on `pr/workflow` never changes, so there is nothing to reset in git. To get back to a clean start:

1. **Close the PR** on GitHub (do not merge it).
2. **Delete the test cases that run created** in Test Management, in the sub-folders under the `TM_FOLDER_ID` folder.
   - Manually: open the folder in Test Management and delete that PR's cases.
   - Or with a command: `tc tm cases -f <folder id>` to list them, then `tc tm rm <case ids>`.
3. Leave the APK alone. It is reused while `expo.version` is the same; on a new version the old Drive APK is replaced.
4. **Sync other changes to `main`** (only if you changed something that is not the feature, like the README or a workflow file on `pr/workflow`):
   - `bash scripts/sync-to-main.sh` is a dry run. It lists what would be copied to `main`, what would be deleted, and what is skipped as the feature.
   - `bash scripts/sync-to-main.sh --apply` does it: it copies those files onto `main`, commits and pushes, then switches you back to `pr/workflow`.
   - Commit and push `pr/workflow` first. The script stops if you have uncommitted or unpushed changes.
5. **Check that the feature did not reach `main`**: `bash scripts/check-feature-not-on-main.sh`. It prints `PASS` when the Transactions person filter is only on `pr/workflow`, and `FAIL` with the reason otherwise. It only reads git, so it is safe to run any time.
6. Open the PR again from `pr/workflow` (step 3).

---

## Internals

### Repo layout

| Path                    | What it is                                                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `frontend/`             | Expo (React Native) Android app, calls the API at `EXPO_PUBLIC_API_URL`                                                     |
| `backend/`              | Express API (Neon Postgres)                                                                                                 |
| `.github/workflows/`    | All workflows, including `tc-pr-pipeline.yml`                                                                               |
| `.github/tc-context/`   | Requirement files Test Companion reads for a PR                                                                             |
| `.test-companionrules/` | Rules the agent follows (see below)                                                                                         |
| `scripts/`              | `make-pr.sh`, `tc-gate.js`, `tc-folder-plan.js`, `check-commit-title.js`, `sync-to-main.sh`, `check-feature-not-on-main.sh` |
| `docs/`                 | Longer notes on the pipeline and environments                                                                               |

### Workflows

Nothing runs on `main` by itself. Everything starts from a PR or the Actions tab.

| Workflow                   | Runs when                                                                     | What it does                                                               |
| -------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **PR title**               | every PR                                                                      | Checks the `type(scope): message` format.                                  |
| **Backend CI**             | PR touches `backend/`                                                         | Lint, format, audit, unit and integration tests, build check.              |
| **Mobile CI**              | PR touches `frontend/`                                                        | Lint, format, type check, tests, Expo doctor, audit, bundle and APK build. |
| **TC PR pipeline**         | PR touches `frontend/` or `.github/tc-context/`, or manually with a PR number | Builds the APK, runs Test Companion, review loop, saves cases.             |
| **Build release APK**      | manual                                                                        | Builds the APK, uploads on a new `expo.version`.                           |
| **Post-deployment checks** | manual                                                                        | Checks API `/health`, a basic call, and the version on BrowserStack.       |

### The TC PR pipeline step by step

Three connected jobs (**YOU** marks a human step):

1. **build**: builds the release APK and uploads it to BrowserStack.
2. **tc-cases**: one machine for the whole Test Companion part, so the install, login and agent context are never lost.
   1. Installs the latest `tc` and signs in.
   2. Gathers the PR diff (lockfiles and `.npmrc` excluded), the PR text and `.github/tc-context/`.
   3. Explores the new build on a real device and prepares new and updated cases (pending, nothing saved).
   4. Posts them on the PR and waits for **YOU**: `/tc approve`, `/tc revise ...` or `/tc reject`.
   5. On revise, resumes the same agent task, changes the cases and asks again.
   6. On approve, saves new cases into sub-folders and updates existing cases in place.
3. **handoff**: runs only after approval and writes the app id and case ids to the run summary for the automation repo.

More detail in [`docs/tc-pr-pipeline.md`](docs/tc-pr-pipeline.md).

### Test Management folders

- New cases go into sub-folders of the `TM_FOLDER_ID` folder, grouped by the agent (for example `Checkout / Card payment`).
- After approval the pipeline creates the missing folders (nested, up to 3 levels) and saves each group in its deepest folder.
- Cases the agent leaves out are saved in the main folder itself. Existing cases are updated where they are.
- `tc` cannot list or delete sub-folders and refuses duplicate names, so a clash becomes `<name> (PR <n>)`. Delete leftover folders by hand.

### Secrets and variables

Already set on this repo (Settings > Secrets and variables > Actions). The pipeline stops at its first step and names anything missing.

| Name                                                                                                                        | Kind     | Used for                                          |
| --------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------- |
| `BROWSERSTACK_USERNAME`, `BROWSERSTACK_ACCESS_KEY`                                                                          | secret   | Device runs, `tc` sign-in, APK upload             |
| `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_STRIPE_PK`, `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME`, `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | secret   | Building the APK                                  |
| `TM_PROJECT`, `TM_FOLDER_ID`                                                                                                | variable | Project and folder the cases are saved in         |
| `TM_PROJECT_NUM`, `TM_FOLDER_NAME`                                                                                          | variable | Only for the link and messages (optional)         |
| `GDRIVE_SERVICE_ACCOUNT_JSON`, `GDRIVE_FOLDER_ID`                                                                           | secret   | Optional: Google Drive upload of the manual build |

### Rules for the agent

`.test-companionrules/no-credential-files.md` tells the agent never to open `.npmrc`, `.env*`, `~/.testcompanion` (including `secrets.json`) or other secret-named files, and to read and edit pending cases only through `tc tm review` commands. Nobody can approve such access in CI, so touching them stops the run. The workflow prompt repeats this.

### Build release APK and post-deployment checks

- **Build release APK** always builds the APK. It uploads to BrowserStack and Google Drive only if `expo.version` in `frontend/app.json` is new. The app id (`bs://...`) is the output `bs_url`.
- **Post-deployment checks** runs after a release.
