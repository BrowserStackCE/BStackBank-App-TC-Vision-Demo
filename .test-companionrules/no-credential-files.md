# Do not open credential-style files

Never open, read, grep or cat these files. They are not needed for generating or revising test cases, and nobody can approve access to them in CI, so touching them stops the run.

- Any `.npmrc` (for example `frontend/.npmrc`, which only sets `legacy-peer-deps`)
- Any `.env` / `.env.*` file (only `*.example` files may be read)
- Anything under `~/.testcompanion` or `/home/runner/.testcompanion`, including `data/secrets.json` and `logs/`
- Any other file whose name looks like a secret (`secrets.*`, `*.pem`, `*.key`, `credentials*`)

## How to work instead

- Read and edit pending test cases only through `tc` commands:
  - `tc tm review --last-generated --json` for ids
  - `tc tm review --list` for steps
  - `tc tm review --edit <id> --from-file <yaml>` to change a case
  - `tc tm review --reject <id>` to drop one
- Use the PR diff, the PR description and the files in `tc-work/` as the source of requirements.
- If a step seems to need one of the files above, report it in the final summary instead of opening it.