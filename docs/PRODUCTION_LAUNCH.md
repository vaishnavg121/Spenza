# Spenza production launch

## Release status

**BLOCKED**. The existing Vercel homepage is reachable, and the original Cloud Run API returns HTTP 500 on `/health`. Per the owner’s decision, Google Cloud billing stays disabled. The new Express API project exists on Vercel Hobby. Supabase Free preview provisioning requires the owner’s Marketplace terms acceptance. No production deployment, migration, paid provisioning, or production data write was performed.

| Item | Verified state |
| --- | --- |
| Starting commit | `b325b0d9810b930af6babdcf8e9b7fff3e0f14b1` on local and live GitHub `main` |
| Working branch | `codex/spenza-production-revival` |
| Existing web | `https://spenza-nu.vercel.app` returned HTTP 200 with the Spenza page title, 2026-12-13 |
| Existing API | `https://spenza-api-qe6apliefq-el.a.run.app`, Cloud Run `asia-south1`, `/health` returned HTTP 500, 2026-12-13 |
| Replacement API | [Vercel `spenza-api`](https://vercel.com/raptors3/spenza-api), Hobby, Express, Node 24.x, root `apps/api`. Hosted preview requires a configured disposable Supabase project. |
| Database | Existing Cloud SQL PostgreSQL 18 instance `spenza-db`, `asia-south1`, suspended. Backup and PITR flags are enabled. Backup freshness, migration state, and restore remain unverified. |
| Receipt storage | Existing `spenza-receipts-prod` GCS bucket, `ASIA-SOUTH1`. Access, signing, CORS, and lifecycle remain unverified. |
| Clerk and Vercel | Vercel project `spenza` already runs on Node 24. The production Clerk publishable-key name is present. The preview publishable-key name is missing from the project environment listing. Configuration values, issuer, and allowed origins remain unverified. |
| Costs | Verified Vercel Hobby and selected the $0 Supabase Free plan for the replacement. Google Cloud billing remains disabled. No new paid resource was provisioned. |

## R1 baseline recovery

The configured checkout was clean and matched the verified GitHub commit. Work proceeded in a local copy under the writable Spenza workspace. It reused development Clerk keys and a disposable loopback PostgreSQL 18.4 cluster. The original checkout and its environment files were preserved.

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
| Normal registration, Google sign-in and recovery | NOT VERIFIED | The browser registration form did not progress past the provider challenge. Separate disposable Clerk test accounts used the provider’s supported sign-in tokens for authenticated application verification. |
| Isolated authenticated acceptance | PASS | Seven disposable development users used real Clerk browser sessions and JWTs and had distinct PostgreSQL identities. Verified mobile invitation acceptance, profile and OLED preference persistence, browser currency search and multi-payer expense creation, offline-disabled submission, refresh and sign-out. API-backed tests checked ledger persistence, read models, receipt bytes using the local adapter, and exact seven-person allocations supplied from an independent restaurant bill calculation. |

## Milestone gates

| Milestone | State |
| --- | --- |
| R1 restore and baseline | Verified locally, including fresh migration replay. Production-shaped data, recorded historical migrations, and restores remain to be reconciled. |
| R2 authentication and account | Verified primary Clerk email is required for identity resolution. Account session transitions discard private query data. Mobile profile persistence and the ordinary password sign-in form with Clerk’s development email challenge passed. Signup, new-account email verification, recovery, Google OAuth, and physical-device/PWA sessions are open. |
| R3 feature and financial verification | Four split methods with two payers, independent exact allocations, single-unit rounding, invalid allocation atomicity, idempotent replay, PostgreSQL persistence, cross-account denial, concurrent edit, void, partial repayment, reversal and seven-person zero sum passed. The isolated browser run also passed reciprocal friend requests, acceptance and decline, receipt removal and reattachment, and recipient-only repayment notifications with group navigation and persisted read state. Hosted receipt storage, advanced expense editing and full failure injection remain open. |
| R4 UI and UX | Refined the public site, added privacy and terms pages, corrected the signup link, added currency-aware search, built-in profile avatars, a multi-payer creation form and appearance selection. Public navigation and overflow passed from 320px to 1920px. Broader authenticated interaction and physical-device audits are open. |
| R5 PWA, performance and accessibility | Production-mode Chrome verified service-worker registration, the manifest, cache exclusions, offline navigation and recovery. The worker waits for an explicit update request. Financial mutations reject offline and TanStack Query will not queue them on reconnect. Physical installation, push delivery, WCAG, and performance acceptance remain open. |
| R6 Vercel and backend | BLOCKED on [Supabase terms acceptance](https://vercel.com/raptors3/~/integrations/accept-terms/supabase?source=cli). Free replacement selected, Vercel Hobby API project created, Express entry and Supabase private receipt adapter implemented. Frontend application database access was removed by migrating friends to Express. No hosted preview has run. |
| R7 security and launch acceptance | Independent reviews found currency drift, offline replay, receipt signing and deletion gaps, and missing Clerk authorized-party enforcement. Source fixes and regression checks address these. The API accepted a real token when issued for the approved origin and denied that token under a different origin allowlist. Production dependency audit has zero critical and zero high advisories, with eight moderate and one low remaining. Web Push stays disabled pending subscription ownership, retry and concurrency verification. Hosted staging and production acceptance remain open. |

## Current local evidence

| Check | Result | Scope |
| --- | --- | --- |
| Frozen install, lint, typecheck, Prisma generation and validation, API and web builds | PASS | Node 24.19.0, pnpm 11.16.0, Next.js 16.4.5, Prisma 5.22.0 |
| Automated regression suites | PASS | 255 API tests in 32 files and 43 web tests in 10 files. Friends coverage moved from web to API with the feature. |
| GitHub CI | PASS | [Free-hosting milestone run](https://github.com/vaishnavg121/Spenza/actions/runs/49109942172) and [browser acceptance fix run](https://github.com/vaishnavg121/Spenza/actions/runs/49110622202). |
| Local Vercel packaging | PASS | The Express preview packaged as a Node 24 function, with the default app export and Linux Prisma engine verified. A copied development environment file was removed from the local build output. Hosted execution remains gated by preview configuration. |
| Compiled API | PASS | Both local runtime configurations returned 200 for liveness and PostgreSQL readiness and 401 for a signed-out profile request. |
| Standalone public browser smoke | PASS | 20 tests across Chrome, mobile Chrome emulation, Edge, Firefox and Playwright WebKit. Two WebKit navigations stalled on the dev server and passed on the standalone server. |
| Responsive public browser checks | PASS | Navigation, keyboard installation help and overflow checks at 320, 360, 390, 412, 480, 768, 1024, 1366, 1440 and 1920 CSS pixels. Desktop and mobile screenshots captured locally. |
| Tracked-history credential screening | PASS for the targeted patterns | Matched credential-shaped strings in vendored Prisma setup examples. No application Clerk secret, GitHub token, Google API key, private key or live database connection was identified by this limited scan. |
| Production readiness | BLOCKED | Marketplace terms acceptance is required to provision the free replacement database and receipt bucket. Hosted preview acceptance, legacy-data reconciliation or fresh-ledger authorization, and separate production migration approval remain outstanding. |

The seven-user fixture uses ticket-based sessions for development accounts. A separate browser test completed ordinary password sign-in and the development email challenge on an existing disposable account. Registration, Google OAuth, account recovery, device restarts, and the Clerk development-session refresh warning remain tracked in the authentication acceptance gate.

## Deployment and rollback gates

- Keep incremental pushes on the revival branch. The existing Vercel production branch and Cloud Run deployment must be treated as live services pending an approved promotion.
- Rehearse migrations against isolated PostgreSQL and reconcile against a production-shaped restore. Have the release owner explicitly approve any production migration after reviewing backup status, reconciliation, and rollback.
- The approved path keeps Google Cloud billing disabled. After the Supabase terms are accepted, provision the isolated free preview, verify the hosted API and receipts, and stage the combined preview. Reconcile existing data or obtain explicit approval for a fresh production ledger before any production migration.
- For a verified future release, record the current Vercel production deployment URL and Cloud Run revision, then roll web and API traffic back to the last compatible versions if needed. Use the [migration runbook](DATABASE_MIGRATION_RUNBOOK.md) for database restoration decisions. No production rollback has been exercised for this revival.
