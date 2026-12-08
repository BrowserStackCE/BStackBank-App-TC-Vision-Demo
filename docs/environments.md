# Environments: how test and production are handled

This repo has **no separate "test" and "prod" deployments or build profiles**. What differs between environments is only the values of environment variables. This page documents what exists today.

## The three places config lives

| Where                         | Used for              | How values get in                                                   |
| ----------------------------- | --------------------- | ------------------------------------------------------------------- |
| `frontend/.env` (git-ignored) | local app development | copy `frontend/.env.example`                                        |
| `backend/.env` (git-ignored)  | local API development | copy `backend/.env.example`; loaded by `dotenv` from `backend/.env` |
| GitHub Actions secrets        | CI and the APK build  | repo Settings > Secrets and variables > Actions                     |
| Host env vars (Render)        | the deployed API      | set in the Render dashboard                                         |

Secrets are never committed: `.env*` is git-ignored everywhere except the `.env.example` templates.

## Frontend (Expo app)

The app reads two values at build time, because Expo inlines `EXPO_PUBLIC_*` variables into the JS bundle:

- `EXPO_PUBLIC_API_URL` is the backend base URL (`frontend/store/api.ts`). If unset it falls back to `https://bs-banking-app.onrender.com`.
- `EXPO_PUBLIC_STRIPE_PK` is the Stripe publishable key (`frontend/app/_layout.tsx`). If unset it falls back to a placeholder, which makes payments fail.
- `EXPO_PUBLIC_CLOUDINARY_*` are used for image upload.

So **the environment an APK talks to is decided when it is built, not at runtime**. To point an APK at another backend or Stripe account, rebuild it with different values.

`__DEV__` is the only runtime switch: in a release build `utils/logger.ts` silences logs and `ErrorBoundary` hides error details.

## Backend (Express API)

Config comes only from environment variables (`backend/.env.example` lists them): database (`PG_SQL_CONNECTION_STRING`, Neon Postgres), `JWT_SECRET`, Stripe secret/publishable keys, Cloudinary, and `FIREBASE_SERVICE_ACCOUNT`. There is no `NODE_ENV` branching in the code, so **which database and which Stripe account the API uses is decided purely by which values the host provides**.

- **Test/dev keys:** Stripe keys starting `sk_test_` / `pk_test_` only move test money. This is what `.env.example` uses.
- **Production:** the same code with live keys and the production database URL set in the Render dashboard.

## What CI does with environments

| Workflow                 | Environment it touches                                                                                                                                                                  |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend-ci.yml`         | none: tests use dummy values and never reach a database, Stripe or Firebase                                                                                                             |
| `mobile-ci.yml`          | none: the bundle and debug APK are built with placeholder values (`example.invalid`, `pk_test_ci_placeholder`) and are never shipped                                                    |
| `build-apk.yml`          | **the shipping build.** Values come from the repository secrets (`EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_STRIPE_PK`, ...), so whatever those secrets point at is what the uploaded APK uses |
| `post-deploy-checks.yml` | the live API: `/health`, a smoke test, and the BrowserStack upload. URL = manual input, else the `EXPO_PUBLIC_API_URL` secret, else the Render URL                                      |

## Practical consequences

1. **One set of secrets = one environment.** `build-apk.yml` builds exactly one flavour. If you want a staging APK and a production APK, you need either two sets of secrets (GitHub _Environments_ named `staging` and `production`) or build inputs. That does not exist yet.
2. **Test on BrowserStack with test keys.** The `BStackBankLatest` APK should be built with `pk_test_` and a staging API, so automated tests never create real charges or touch production data.
3. **`post-deploy-checks.yml` is read-only.** It only calls `GET /health`, `GET /` and an unauthenticated `GET /cards`; it creates no data.
4. **Secrets rotation:** a value that appears in a chat, log or commit should be treated as exposed and rotated.

## Recommended next step (not implemented)

Add GitHub Environments `staging` and `production`, each with its own `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_STRIPE_PK` and BrowserStack settings, and give `build-apk.yml` an `environment:` input. The same workflow then builds either flavour without editing code.
