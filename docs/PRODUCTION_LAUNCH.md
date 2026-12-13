# Spenza production launch

## Release status

**BLOCKED**. The existing Vercel homepage is reachable, but the existing Cloud Run API returns HTTP 500 on `/health`. Google Cloud reports billing disabled and the production database suspended. Authenticated preview and production acceptance remain open. No production deployment, migration, paid provisioning, or production data write was performed.

| Item | Verified state |
| --- | --- |
| Starting commit | `b325b0d9810b930af6babdcf8e9b7fff3e0f14b1` on local and live GitHub `main` |
| Working branch | `codex/spenza-production-revival` |
| Existing web | `https://spenza-nu.vercel.app` returned HTTP 200 with the Spenza page title, 2026-12-13 |
| Existing API | `https://spenza-api-qe6apliefq-el.a.run.app`, Cloud Run `asia-south1`, `/health` returned HTTP 500, 2026-12-13 |
| Database | Existing Cloud SQL PostgreSQL 18 instance `spenza-db`, `asia-south1`, suspended. Backup and PITR flags are enabled. Backup freshness, migration state, and restore remain unverified. |
| Receipt storage | Existing `spenza-receipts-prod` GCS bucket, `ASIA-SOUTH1`. Access, signing, CORS, and lifecycle remain unverified. |
| Clerk and Vercel | Vercel project `spenza` already runs on Node 24. The production Clerk publishable-key name is present. The preview publishable-key name is missing from the project environment listing. Configuration values, issuer, and allowed origins remain unverified. |
| Costs | Google Cloud project billing is disabled. No new paid resource was provisioned. Current usage, past invoices, and reactivation costs remain unverified. |

## R1 baseline recovery

The configured checkout at `C:\Users\gvnag\Documents\Spenza` was clean and matched the verified GitHub commit. The work proceeded in a local copy under the writable Spenza workspace. Only development Clerk keys were reused. The prior API database URL was remote and the baseline used an isolated loopback PostgreSQL 18.4 cluster. The original checkout and its environment files were preserved.

- Node is set to major 24 in repository tooling. The laptop ran `24.19.0`. pnpm remains pinned at `11.16.0`, which requires Node 22.13 or newer. [pnpm compatibility](https://pnpm.io/installation) and [Vercel Node runtime support](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).
- The Playwright suite uses a dedicated web port and can target an explicitly configured web URL. The Clerk route assertion follows Spenza's `/login` route.
- The production API now requires an explicit PostgreSQL URL. Regression tests cover missing, empty, invalid, and valid production values and the default development URL.

| Check | Result | Evidence |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | PASS | 859 packages installed on Windows with pnpm 11.16.0. Large registry downloads required a longer timeout. |
| Prisma generation and `pnpm prisma:validate` | PASS | Prisma Client 5.22.0 generated and the checked-in schema validated. |
| `pnpm lint` | PASS | API and web passed. |
| `pnpm typecheck` | PASS | Shared contracts, API and web passed. |
| `pnpm test` | PASS | 217 API tests across 28 files and 40 web tests across 8 files. Includes 3 new environment-validation tests. |
| `pnpm build:api` | PASS | `apps/api/dist/server.js` and `packages/contracts/dist/index.js` produced. |
| `pnpm build:web` | PASS | Next.js 16.3.0 compiled, type-checked and generated the production route table using local development configuration. |
| `pnpm dev:api`, `pnpm --filter @spenza/api start` | PASS | Both runtimes returned 200 on `/v1/health`, 204 for the browser CORS preflight, and 401 for a signed-out `/v1/me`. |
| `pnpm dev:web` | PASS | Started on port 3001 after the default 3000 was occupied. |
| `pnpm --filter @spenza/web test:e2e` | PASS | 4 tests of the public homepage and signed-out dashboard redirect in desktop Chrome and emulated mobile Chrome against Spenza on port 3001. |
| Disposable PostgreSQL schema startup | PASS | Prisma applied the current schema to the loopback-only test database with `db push`. |
| Empty PostgreSQL migration rehearsal | PASS | The original chain failed with P3018/42P01. Added a historical baseline and the missing additive receipt/notification SQL. All five migrations succeeded against an empty schema, and the new forward migration also succeeded against a schema already on the preceding revision. Prisma found no model-level schema drift in either schema. |
| Real authentication and multi-user verification | PARTIAL | Five disposable Clerk development accounts established real browser sessions using Clerk sign-in tokens. Verified Clerk JWTs mapped to distinct PostgreSQL users. Guest invitation routing, mobile acceptance, mobile profile persistence, refresh and sign-out passed. The browser registration form did not progress past the provider challenge, and Google sign-in and recovery remain unverified. |

## Milestone gates

| Milestone | State |
| --- | --- |
| R1 restore and baseline | Verified locally, including fresh migration replay. Production-shaped data, recorded historical migrations, and restores remain to be reconciled. |
| R2 authentication and account | Verified primary Clerk email is required for identity resolution. Account session transitions discard private query data. Mobile profile and avatar persistence passed in the authenticated browser. Normal signup, email verification, login, recovery, Google, and physical-device/PWA sessions are open. |
| R3 feature and financial verification | Four split methods with two payers, exact independent allocations, idempotent replay, database persistence, unauthorized reads, concurrent edit, void, partial repayment and reversal passed via the local API using real browser JWTs. See the [feature matrix](FEATURE_VERIFICATION_MATRIX.md) for open checks. |
| R4 UI and UX | NOT VERIFIED. Baseline smoke evidence covers the public homepage. |
| R5 PWA, performance and accessibility | NOT VERIFIED. |
| R6 Vercel and backend | BLOCKED for production. The existing backend, suspended database and existing receipt bucket are identified. |
| R7 security and launch acceptance | NOT VERIFIED. Secondary review, preview, production smoke, and release gates remain open. |

## Deployment and rollback gates

- Keep incremental pushes on the revival branch. The existing Vercel production branch and Cloud Run deployment must be treated as live services pending an approved promotion.
- Rehearse migrations against isolated PostgreSQL and reconcile against a production-shaped restore. Have the release owner explicitly approve any production migration after reviewing backup status, reconciliation, and rollback.
- The recovery path starts with confirming the existing hosting and GCP account state. A budget and owner approval are required for paid infrastructure reactivation or replacement.
- For a verified future release, record the current Vercel production deployment URL and Cloud Run revision, then roll web and API traffic back to the last compatible versions if needed. Use the [migration runbook](DATABASE_MIGRATION_RUNBOOK.md) for database restoration decisions. No production rollback has been exercised for this revival.
