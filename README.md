# BrowserStack Bank

A demo mobile banking app: an Expo (React Native) app in `frontend/` and an Express API in `backend/`.

## Repository layout

```
frontend/          Expo / React Native app
  app/             Screens (Expo Router): (banking)/ customer tabs, (admin)/ admin screens
  components/      Shared UI (shimmer, auth modal, error boundary)
  constants/       Theme and shop catalogue
  hooks/ store/ types/ utils/
  plugins/         Expo config plugins (incl. network security config for BrowserStack network logs)
  scripts/         APK upload helpers (BrowserStack App Automate, Google Drive)
  __tests__/       Jest unit tests
backend/           Express API (Neon Postgres, Stripe, Firebase, Cloudinary)
  routes/ middleware/ tests/{unit,integration}
scripts/make-pr.sh Opens the `feat(dev):` PR that triggers the APK build
.github/workflows/ CI (see below)
```

The app talks to the API at `EXPO_PUBLIC_API_URL` (default `https://bs-banking-app.onrender.com`); that URL is unchanged by the folder layout.

## Features

- Email/password login and signup, with the session kept across app restarts
- Dashboard with balance, quick actions and recent transactions
- Transfers authorised with biometrics / device passcode; card payments through Stripe
- Cards, shop, chat, currency by location, network check, shake-to-report, admin area

## Getting started

### Frontend

```bash
cd frontend
npm install
cp .env.example .env        # fill in the values
npm run android             # development build required (native modules such as Stripe)
```

Scripts: `npm run lint`, `format:check`, `typecheck`, `test`, `doctor`, `export:android`.

### Backend

```bash
cd backend
npm install
cp .env.example .env        # fill in the values
npm run dev
```

Scripts: `npm run lint`, `format:check`, `test`, `test:integration`, `build`. Health probe: `GET /health`.

## CI / CD (`.github/workflows`)

| Workflow                 | Trigger                                              | What it does                                                                                                                                                    |
| ------------------------ | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend-ci.yml`         | PR / push to `main` touching `backend/`              | checkout, Node 22, `npm ci`, lint, Prettier check, `npm audit` (high+), unit tests, integration tests (real Express app over HTTP), build validation            |
| `mobile-ci.yml`          | PR / push to `main` touching `frontend/`             | `npm ci`, lint, Prettier check, `tsc --noEmit`, Jest, `expo-doctor`, `npm audit` (critical), `expo export --platform android`, then prebuild + Gradle debug APK |
| `build-apk.yml`          | merged `feat(dev):` PR from `pr/workflow`, or manual | release APK build, upload to BrowserStack App Automate (`BStackBankLatest`) and Google Drive                                                                    |
| `post-deploy-checks.yml` | after APK build, nightly, manual                     | `/health` check with cold-start retries, API smoke test, verifies the APK is on BrowserStack                                                                    |

Required secrets: `BROWSERSTACK_USERNAME`, `BROWSERSTACK_ACCESS_KEY`, `EXPO_PUBLIC_STRIPE_PK`, `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME`, `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET`, and optionally `GDRIVE_SERVICE_ACCOUNT_JSON`, `GDRIVE_FOLDER_ID`.

## Environments (test vs production)

Which backend, database and Stripe account an app build uses is decided only by environment variables (`EXPO_PUBLIC_*` baked in at build time for the app; host env vars for the API). See [docs/environments.md](docs/environments.md).

## BrowserStack network logs

`frontend/plugins/withNetworkSecurityConfig.js` adds `res/xml/network_security_config.xml` (trusting user CAs) and sets `android:networkSecurityConfig` on `<application>` on every `expo prebuild`. Rebuild and upload a new APK, point `browserstack.yml` at the new `bs://` id, and re-run.

## Notes

- Shop product images are remote stock photos listed in `frontend/constants/products.ts`.
- Card shades live in `frontend/constants/theme.ts` (`CARD_THEMES`).
