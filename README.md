# BrowserStack Bank

A demo banking app (Expo Android app + Express API) wired to a GitHub pipeline that uses **Test Companion** to turn every PR into reviewed test cases in Test Management.
Open a PR, the pipeline explores the new build on a real device, and you approve the cases from a PR comment.

## Table of contents

1. [How to use it](#how-to-use-it)
   - [1. Fork it](#1-fork-it)
   - [2. Add your credentials](#2-add-your-credentials)
   - [3. Know the branches](#3-know-the-branches)
   - [4. Trigger the PR pipeline](#4-trigger-the-pr-pipeline)
   - [5. What happens after you trigger it](#5-what-happens-after-you-trigger-it)
   - [6. Review the cases from the PR comment](#6-review-the-cases-from-the-pr-comment)
   - [7. Start over](#7-start-over)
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

### 1. Fork it

- Fork this repo (or use it as a template) and clone your copy.
- Install the [GitHub CLI](https://cli.github.com) and sign in once: `gh auth login`. No token to create or paste.

### 2. Add your credentials

A fork does not copy secrets, so set up your copy once:

- `cp .env.secrets.example .env.secrets` and fill in the values (it is git-ignored).
- `./scripts/setup-secrets.sh` sends them to your repo as GitHub secrets and variables (add `--dry-run` to preview).
- Test Management ids: run `tc tm projects` for `TM_PROJECT` and `tc tm folders -p <project>` for `TM_FOLDER_ID`.
- The pipeline stops at its first step and names anything still missing.

### 3. Know the branches

- **`main`**: the final production code plus the pipeline itself (workflows, scripts, docs). It is tagged `prod-baseline`. No demo feature lives here.
- **`pr/workflow`**: the working branch. It holds the demo feature (the Transactions person filter), its tests and the requirement files in `.github/tc-context/`. All new work goes here, never straight on `main`.

### 4. Trigger the PR pipeline

- Put the requirement material (md, txt, pdf, docx, screenshots) in `.github/tc-context/`.
- `git checkout pr/workflow`, make your change.
- Run `./scripts/make-pr.sh "feat(app): what you changed"`. The title must be `type(scope): message`.
- Merge the PR later with **Merge commit** so the title stays in the history.

### 5. What happens after you trigger it

- The checks run (PR title, Backend CI, Mobile CI).
- The pipeline builds the release APK and uploads it to BrowserStack as `BStackBankPR<n>`.
- Test Companion reads the PR diff, the PR text and `.github/tc-context/`.
- It explores the new build on a real device.
- It prepares new test cases and updates to existing cases that the PR made wrong.
- Nothing is saved to Test Management yet; the cases wait for you.

### 6. Review the cases from the PR comment

The pipeline posts the **new cases** and the **proposed updates to existing cases** (the diff) as a comment on the PR. Reply on the PR (write access needed):

- `/tc approve`: save the new cases and apply the updates in Test Management.
- `/tc revise <what to change>`: the same agent changes the cases and posts again (up to 5 rounds).
- `/tc reject`: stop, nothing is written.
- No reply within 120 minutes ends the run with nothing written.

### 7. Start over

To drop everything on `pr/workflow` and go back to production code (close any open PR from it first):

```bash
git fetch origin --tags
git checkout pr/workflow
git reset --hard prod-baseline
git push --force-with-lease origin pr/workflow
```

---

## Internals

### Repo layout

| Path                    | What it is                                                              |
| ----------------------- | ----------------------------------------------------------------------- |
| `frontend/`             | Expo (React Native) Android app, calls the API at `EXPO_PUBLIC_API_URL` |
| `backend/`              | Express API (Neon Postgres)                                             |
| `.github/workflows/`    | All workflows, including `tc-pr-pipeline.yml`                           |
| `.github/tc-context/`   | Requirement files Test Companion reads for a PR                         |
| `.test-companionrules/` | Rules the agent follows (see below)                                     |
| `scripts/`              | `make-pr.sh`, `setup-secrets.sh`, `tc-gate.js`, `tc-folder-plan.js`     |
| `docs/`                 | Longer notes on the pipeline and environments                           |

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

**Left for you after that:** merge the PR with **Merge commit**, and start the automation from the separate test repo using the `handoff` summary.

More detail in [`docs/tc-pr-pipeline.md`](docs/tc-pr-pipeline.md).

### Test Management folders

- New cases go into sub-folders of the `TM_FOLDER_ID` folder, grouped by the agent (for example `Checkout / Card payment`).
- After approval the pipeline creates the missing folders (nested, up to 3 levels) and saves each group in its deepest folder.
- Cases the agent leaves out are saved in the main folder itself. Existing cases are updated where they are.
- `tc` cannot list or delete sub-folders and refuses duplicate names, so a clash becomes `<name> (PR <n>)`.

### Secrets and variables

| Name                                                                                                                        | Kind     | Used for                                          |
| --------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------- |
| `BROWSERSTACK_USERNAME`, `BROWSERSTACK_ACCESS_KEY`                                                                          | secret   | Device runs, `tc` sign-in, APK upload             |
| `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_STRIPE_PK`, `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME`, `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | secret   | Building the APK                                  |
| `TM_PROJECT`, `TM_FOLDER_ID`                                                                                                | variable | Project and folder the cases are saved in         |
| `TM_PROJECT_NUM`, `TM_FOLDER_NAME`                                                                                          | variable | Only for the link and messages (optional)         |
| `GDRIVE_SERVICE_ACCOUNT_JSON`, `GDRIVE_FOLDER_ID`                                                                           | secret   | Optional: Google Drive upload of the manual build |

PRs from forks never get secrets, so open the PR inside your own copy of the repo.

### Rules for the agent

`.test-companionrules/no-credential-files.md` tells the agent never to open `.npmrc`, `.env*`, `~/.testcompanion` (including `secrets.json`) or other secret-named files, and to read and edit pending cases only through `tc tm review` commands. Nobody can approve such access in CI, so touching them stops the run. The workflow prompt repeats this.

### Build release APK and post-deployment checks

- **Build release APK** always builds the APK. It uploads to BrowserStack and Google Drive only if `expo.version` in `frontend/app.json` is new. The app id (`bs://...`) is the output `bs_url`.
- **Post-deployment checks** runs after a release.
