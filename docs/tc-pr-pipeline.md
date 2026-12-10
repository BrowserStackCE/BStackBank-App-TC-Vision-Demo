# TC PR pipeline

Workflow: `.github/workflows/tc-pr-pipeline.yml`. Starts on a PR to `main` (frontend / context changes) or manually with a PR number.

| Job        | What it does                                                                                                                                                                                                                              |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `build`    | Builds the release APK, uploads it to BrowserStack as `BStackBankPR<n>`.                                                                                                                                                                  |
| `tc-cases` | One runner for all of Test Companion: installs the **latest** `tc`, gathers requirements (PR diff, PR text, files in `.github/tc-context/`), explores the new build, prepares new cases and updates to existing ones, then waits for you. |
| `handoff`  | Runs only after approval; summary for the automation repo.                                                                                                                                                                                |

Cases stay pending (nothing in Test Management) until you approve.

## Steering from the PR

Comment on the PR (write access required):

- `/tc approve`: save new cases and apply updates in Test Management.
- `/tc revise <instruction>`: the same agent task is resumed on the same machine and changes the cases, then asks again (max 5 rounds).
- `/tc reject`: stop, nothing written.

No answer within 120 min ends the run with nothing written.

## Test Management folders

New cases go into sub-folders of the folder set in the `TM_FOLDER_ID` variable of the `TM_PROJECT` project. The agent groups the pending cases (`tc-work/folders.json`, for example `Checkout / Card payment`), and after approval the pipeline creates the missing folders (nested, up to 3 levels) and saves each group into its deepest folder. Cases the agent leaves out are saved in Functional itself. Existing cases are updated where they already are.

Limits of `tc` on BrowserStack Test Management:

- It can create folders and nest them (`tc tm create-folder --parent`), and save cases into a folder by id.
- It cannot list sub-folders or delete folders, and it refuses a duplicate name. If a folder name already exists (for example from an earlier run), the pipeline creates `<name> (PR <n>)` instead; delete leftover folders by hand in Test Management.

## Setup on your own account

The Test Management ids are repository **variables** (`TM_PROJECT`, `TM_FOLDER_ID`, ...), not values in the workflow, and credentials are repository **secrets**. `./scripts/setup-secrets.sh` reads `.env.secrets` and sets them with the GitHub CLI (`gh auth login` once, no token). The first step of `tc-cases` fails fast and names anything missing. PRs from forks never get secrets, so open the PR inside your own copy of the repo.

## Why one `tc-cases` job

Separate jobs get separate machines, which would lose the tc install, login, task and device context. Stages are steps in one job instead.

## Baseline (do this yourself on main)

```bash
git checkout main && git pull
git tag -a prod-baseline -m "Production baseline: final up-to-date app before the new feature"
git push origin prod-baseline
```

Or, as a commit: `git commit --allow-empty -m "chore(repo): mark production baseline before new feature"`.
