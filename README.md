# BrowserStack Bank

A demo banking app with two parts and a set of GitHub workflows around them.

## The app

- **`frontend/`**: the Expo (React Native) Android app. It talks to the API at `EXPO_PUBLIC_API_URL`.
- **`backend/`**: the Express API (Neon Postgres) that the app calls.

## How the workflows work

Nothing runs on `main` by itself. Everything starts from a pull request or from the Actions tab.

### 1. Open a PR

Run `./scripts/make-pr.sh "feat(app): add card freeze"`. The title must be `type(scope): message`:

- **type:** `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`
- **scope:** `app`, `api`, `ci`, `deps`, `docs`, `build`, `repo`

The script checks the title, commits to `pr/workflow` and opens the PR. Merge with **Merge commit** so the title stays in the history.

All new work goes on the **`pr/workflow`** branch, never directly on `main`.

To throw away everything on `pr/workflow` and go back to the final production code (the `prod-baseline` tag on `main`):

```bash
git fetch origin --tags
git checkout pr/workflow
git reset --hard prod-baseline
git push --force-with-lease origin pr/workflow
```

This deletes every commit and uncommitted change on `pr/workflow`. Close any open PR from that branch first.

## The demo feature: filter Transactions by person

Built on `pr/workflow` to show self-healing and test-case updates. Requirements and screenshots (old screen, new screen with the dropdown closed and open) are in `.github/tc-context/` and are read by Test Companion.

**How earlier test cases change** (any case that touches the Transactions list)

- A step that checks the Credit / Debit badge changes to check the amount's sign and colour.
- A step that reads the note or reference id gets one extra step before it: tap the row to expand it.
- "Scroll to find a person's transaction" is replaced by two steps: open the person dropdown, choose the person.
- New cases cover the dropdown, the result line and Clear, the empty state, and person + type chip together.

## Push the feature and start the workflow

1. Make sure you are on the feature branch: `git checkout pr/workflow`.
2. Remove files you don't want in the PR (for example `discussion.txt`).
3. Run `./scripts/make-pr.sh "feat(app): filter transactions by person"`. It checks the title, commits, pushes `pr/workflow` and opens the PR to `main`.
4. The PR starts the workflows. **TC PR pipeline** is the one that matters here.

**What happens, in order** (**YOU** marks a human step)

1. PR title, Backend CI and Mobile CI run automatically.
2. TC PR pipeline: `build` makes the release APK of the PR and uploads it to BrowserStack.
3. `tc-cases` starts one machine and installs the latest `tc`.
4. It reads the PR diff, the PR text and everything in `.github/tc-context/`.
5. It explores the new build on a real device.
6. It prepares new cases and updates to existing cases. Nothing is saved to Test Management yet.
7. It posts them as a comment on the PR and waits.
8. **YOU** read the comment and reply `/tc approve`, `/tc revise <what to change>` or `/tc reject`.
9. On `/tc revise`, the same agent changes the cases and posts again (back to step 8, up to 5 rounds).
10. On `/tc approve`, the new cases are saved into nested sub-folders under the Functional folder (created if missing, up to 3 levels, grouped by the agent), and the existing cases are updated in place in their own folders.
11. `handoff` writes the app id and case ids to the run summary.

**What is left for you after that**

- **YOU** merge the PR with **Merge commit** when you are happy with the code.
- **YOU** start the automation step from the separate test repo, using the app id and the approved cases from the `handoff` summary. It is not part of this repo's workflow.
- To demo again, run the reset command above.

### 2. Checks on every PR

| Workflow       | Runs when              | What it does                                                                                            |
| -------------- | ---------------------- | ------------------------------------------------------------------------------------------------------- |
| **PR title**   | every PR               | Checks the title format.                                                                                |
| **Backend CI** | PR touches `backend/`  | Lint, format, security audit, unit and integration tests, build check.                                  |
| **Mobile CI**  | PR touches `frontend/` | Lint, format, type check, tests, Expo doctor, security audit, JS bundle build, Android APK build check. |

### 3. Test Companion PR pipeline

**TC PR pipeline** runs on a PR that touches `frontend/` or `.github/tc-context/`, or manually with a PR number. It has three connected jobs:

1. **build**: builds the release APK of the PR and uploads it to BrowserStack App Automate as `BStackBankPR<n>`, so each PR has its own app.
2. **tc-cases**: one machine for the whole Test Companion part, so the install, login and agent context are never lost.
   - Gathers requirements from the PR code diff, the PR text and any files in `.github/tc-context/` (md, txt, pdf, docx).
   - Explores the new build on a real device.
   - Prepares new test cases and updates to existing ones. Nothing is saved to Test Management yet.
   - Posts them on the PR and waits for your comment (up to 120 minutes):
     - `/tc approve`: saves the new cases and applies the updates in Test Management.
     - `/tc revise <instruction>`: the same agent task changes the cases and asks again (up to 5 rounds).
     - `/tc reject`: stops, nothing is written.
3. **handoff**: runs only after approval and writes the app id and case ids to the run summary for the automation repo.

More detail in [`docs/tc-pr-pipeline.md`](docs/tc-pr-pipeline.md).

### 4. Build the release APK

**Build release APK** is manual: Actions tab, **Build release APK**, **Run workflow**.

- The APK is always built.
- It is uploaded to BrowserStack and Google Drive **only if the version in `frontend/app.json` is new**. Same version: nothing is re-uploaded.
- On a new version, Drive keeps just the new APK; older ones are deleted after the new one is uploaded.
- The BrowserStack app id (`bs://...`) is the workflow output `bs_url` and is shown in the run summary.

To ship a new build, change `expo.version` in `frontend/app.json` in your PR.

### 5. After a release

**Post-deployment checks** is manual. It checks the API `/health`, a basic API call, and that the version in `app.json` is on BrowserStack.

## Secrets

Repo Settings, Secrets: `BROWSERSTACK_USERNAME`, `BROWSERSTACK_ACCESS_KEY`, `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_STRIPE_PK`, `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME`, `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET`. Optional: `GDRIVE_SERVICE_ACCOUNT_JSON`, `GDRIVE_FOLDER_ID`.
