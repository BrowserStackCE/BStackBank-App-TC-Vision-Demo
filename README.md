# BrowserStack Bank

A demo banking app. `frontend/` is the Expo (React Native) app, `backend/` is the Express API.

## Run it

```bash
# app
cd frontend && npm install && cp .env.example .env   # fill in .env
npm run android

# api
cd backend && npm install && cp .env.example .env    # fill in .env
npm run dev
```

The app calls the API at `EXPO_PUBLIC_API_URL` (default `https://bs-banking-app.onrender.com`).

## Check your code

| Where      | Command                                    |
| ---------- | ------------------------------------------ |
| `frontend` | `npm run lint`, `typecheck`, `test`        |
| `backend`  | `npm run lint`, `test`, `test:integration` |

## Open a PR

Run `./scripts/make-pr.sh "feat(app): add card freeze"`. The title must be `type(scope): message`:

- **type:** `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`
- **scope:** `app`, `api`, `ci`, `deps`, `docs`, `build`, `repo`

The script checks the title, commits to `pr/workflow`, and opens the PR. CI checks the title again. Merge with **Merge commit** so the title stays in the history.

## Build the APK

Nothing runs on `main` by itself. To build: Actions tab, **Build release APK**, **Run workflow**.

- The APK is always built.
- It is uploaded to BrowserStack and Google Drive **only if the version in `frontend/app.json` is new**. Same version: nothing is re-uploaded.
- On a new version, Drive keeps just the new APK; older ones are deleted after the new one is uploaded.
- The BrowserStack app id (`bs://...`) is the workflow output `bs_url` and is shown in the run summary. A later workflow or another repo can use it.

To ship a new build, change `expo.version` in `frontend/app.json` (for example `2.0.1` to `2.0.2`) in your PR.

## What runs

- **Backend CI** and **Mobile CI**: lint, tests and a build on every PR that touches `backend/` or `frontend/`.
- **PR title**: checks the title format on every PR.
- **Build release APK**: manual, see above.
- **Post-deployment checks**: manual. It checks `/health`, a basic API call, and that the version in `app.json` is on BrowserStack.

Secrets used (repo Settings, Secrets): `BROWSERSTACK_USERNAME`, `BROWSERSTACK_ACCESS_KEY`, `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_STRIPE_PK`, `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME`, `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET`. Optional: `GDRIVE_SERVICE_ACCOUNT_JSON`, `GDRIVE_FOLDER_ID`.

## Good to know

- **Test vs production:** the app and API use whatever environment values they are built or deployed with. See [docs/environments.md](docs/environments.md).
- **BrowserStack network logs:** `frontend/plugins/withNetworkSecurityConfig.js` makes the app trust BrowserStack's certificate. Rebuild the APK to pick it up.
