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

## Build the APK (trigger the workflow)

1. Make your change.
2. Run `./scripts/make-pr.sh "what you changed"`.
3. Merge the PR it opens into `main`.

The script adds a line to `trigger.txt`, commits to `pr/workflow` as `feat(dev): <message>`, and opens the PR. Merging that PR runs **Build release APK**, which uploads the app to BrowserStack as `BStackBankLatest`.

No PR needed? Actions tab, **Build release APK**, **Run workflow**.

## What runs automatically

- **Backend CI** and **Mobile CI**: lint, tests and a build on every PR that touches `backend/` or `frontend/`.
- **Build release APK**: see above.
- **Post-deployment checks**: after each APK build and nightly. It checks `/health`, a basic API call, and that the APK is on BrowserStack.

Secrets used (repo Settings, Secrets): `BROWSERSTACK_USERNAME`, `BROWSERSTACK_ACCESS_KEY`, `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_STRIPE_PK`, `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME`, `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET`. Optional: `GDRIVE_SERVICE_ACCOUNT_JSON`, `GDRIVE_FOLDER_ID`.

## Good to know

- **Test vs production:** the app and API use whatever environment values they are built or deployed with. See [docs/environments.md](docs/environments.md).
- **BrowserStack network logs:** `frontend/plugins/withNetworkSecurityConfig.js` makes the app trust BrowserStack's certificate. Rebuild the APK to pick it up.
