# Spenza production launch

## Release status

**The production API is live, and the web candidate is staged.** The owner authorized an empty ledger, the required migrations and promotion after release acceptance. The owner accepted the Clerk Marketplace terms, and Vercel provisioned the free production identity instance. The public web domain serves the previous deployment pending production authentication and multi-user financial acceptance.

| Item | Verified state |
| --- | --- |
| Starting commit | `b325b0d9810b930af6babdcf8e9b7fff3e0f14b1` on local and live GitHub `main` |
| Working branch | `codex/spenza-production-revival` |
| Existing web | `https://spenza-nu.vercel.app` returned HTTP 200 with the Spenza page title, 2026-12-13 |
| Existing API | `https://spenza-api-qe6apliefq-el.a.run.app`, Cloud Run `asia-south1`, `/health` returned HTTP 500, 2026-12-13 |
| Staging web | [Spenza protected preview](https://spenza-revival-preview-raptors3.vercel.app), project `spenza-web-preview`, Vercel staging `dpl_4nLxBczd52NoC2BYCAkmLXcsaLMY`, source `a0ea4a9`. |
| Staging API | [Protected Vercel API](https://spenza-api-preview-raptors3.vercel.app), Express in Mumbai on Node 24, deployment `dpl_6xDuUhZHdmJ8Q8rxKK1KruR8S1PA`, source `a0ea4a9`. |
| Database | Separate Supabase Free Mumbai projects `spenza-preview-data` and `spenza-production-data`. Both use a private `spenza` schema and a dedicated limited pooled runtime role. Production has all five migrations applied and zero users, groups, expenses, settlements or receipts. The legacy Google Cloud database and backups remain preserved with billing suspended. |
| Receipt storage | Separate private staging and production `spenza-receipts` buckets, each with a 10 MiB limit and JPEG, PNG and WebP support. Live upload, read and removal evidence is staging-only. |
| Production API | [Production API readiness](https://spenza-api-production.vercel.app/health/ready) on `dpl_3YSH4CBsxBQDVPZrcWPrommoRZer`, source `16a023a`. Liveness and database readiness returned 200, signed-out profile requests returned 401, and CORS accepted the exact public web origin. |
| Clerk and Vercel | Staging uses development credentials and exact-origin checks. Production-only keys in both projects belong to the new live Clerk instance. Clerk verified the configured same-domain proxy at `https://spenza-nu.vercel.app/__clerk`. |
| Notifications | The free release uses in-app settlement notifications. Browser push registration and dispatch are disabled by default. Cross-device background delivery and durable worker scheduling remain outside verified coverage. |
| Costs | Vercel Hobby and Supabase Free for staging and production. Google Cloud billing is disabled. Paid resource count for this work is zero. |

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
| R3 feature and financial verification | Four split methods with two payers, independent exact allocations, single-unit rounding, invalid allocation atomicity, idempotent replay, PostgreSQL persistence, cross-account denial, concurrent edit, void, partial repayment, reversal and seven-person zero sum passed locally. Protected staging verified the core split and settlement flows, friend requests, private receipt removal and reattachment, and read models. Advanced expense editing and full failure injection remain open. |
| R4 UI and UX | Refined the public site, added privacy and terms pages, corrected the signup link, added currency-aware search, built-in profile avatars, a multi-payer creation form and appearance selection. Public navigation and overflow passed from 320px to 1920px. Broader authenticated interaction and physical-device audits are open. |
| R5 PWA, performance and accessibility | Production-mode Chrome verified service-worker registration, the manifest, cache exclusions, offline navigation and recovery. The worker waits for an explicit update request. Financial mutations reject offline and TanStack Query will not queue them on reconnect. Physical installation, push delivery, WCAG, and performance acceptance remain open. |
| R6 Vercel and backend | Protected staging deployed. Direct API health and PostgreSQL readiness returned 200. Requests without a Clerk session returned 401 through the web relay. [Deployment guide](DEPLOYMENT.md). |
| R7 security and launch acceptance | Independent reviews found currency drift, offline replay, receipt signing and deletion gaps, missing Clerk authorized-party enforcement, and preview relay header and body handling gaps. The approved-origin token passed and a different origin allowlist denied it. Production dependency audit has zero critical and zero high advisories, with eight moderate and one low remaining. Web Push stays disabled pending subscription ownership, retry and concurrency verification. Public production acceptance remains open. |

## Current local evidence

| Check | Result | Scope |
| --- | --- | --- |
| Frozen install, lint, typecheck, Prisma generation and validation, API and web builds | PASS | Node 24.19.0, pnpm 11.16.0, Next.js 16.4.5, Prisma 5.22.0 |
| Automated regression suites | PASS | 256 API tests in 32 files and 46 web tests in 11 files. |
| GitHub CI | PASS | [Hosted build revision](https://github.com/vaishnavg121/Spenza/actions/runs/49117871319) and [relay hardening revision](https://github.com/vaishnavg121/Spenza/actions/runs/49360401014). |
| Vercel packaging | PASS | Hosted Express build and database readiness verified the packaged Linux Prisma engine. Deployment sources were archived from committed files and inspected for local environment files before upload. |
| Compiled API | PASS | Both local runtime configurations returned 200 for liveness and PostgreSQL readiness and 401 for a signed-out profile request. |
| Standalone public browser smoke | PASS | The audited build passed all 20 tests across Chrome, mobile Chrome emulation, Edge, Firefox and Playwright WebKit. |
| Responsive public browser checks | PASS | Navigation, keyboard installation help and overflow checks at 320, 360, 390, 412, 480, 768, 1024, 1366, 1440 and 1920 CSS pixels. Desktop and mobile screenshots captured locally. |
| Tracked-history credential screening | PASS for the targeted patterns | Matched credential-shaped strings in vendored Prisma setup examples. No application Clerk secret, GitHub token, Google API key, private key or live database connection was identified by this limited scan. |
| Production readiness | BLOCKED | Legacy-data reconciliation or explicit authorization for a fresh ledger, separate production migration approval, normal Clerk registration and remaining production acceptance checks are outstanding. |

The multi-user staging fixture uses ticket-based sessions for development accounts. Separate browser tests completed ordinary password sign-in on an existing disposable account and normal registration on a generated staging deployment. A real email code arrived in a private test inbox and verification opened the dashboard. Production authentication and account recovery remain tracked in the acceptance gate.

## Hosted staging evidence

| Check | Result | Evidence |
| --- | --- | --- |
| Hosted HTTP and isolation | PASS | Both staging aliases require Vercel authentication. With authorized access, the API returned 200 for liveness and database readiness. The web relay returned 200 for API health and 401 for the signed-out profile, preserved request IDs, and marked responses private and uncached. |
| Desktop and mobile browser smoke | PASS | Landing, viewport overflow, sign-in redirect and Clerk widget checked at 1366 and 390 CSS pixels. Chrome screenshots retained locally. |
| Clerk browser journeys | PASS on staging for signup, verification and sign-in | A browser completed the ordinary signup form and verified a delivered email code. Password sign-in passed separately with a disposable existing account. Separate sessions passed device emulation, guest invitation and real JWT-based access. |
| Ledger, Friends, receipts and notifications | PASS for covered staging workflows | Independent split totals, replay, concurrency, receipt authorization and byte checks, recipient-only repayment notification with navigation and persisted read state, reciprocal friend requests, and search, dashboard, activity and analytics were checked in isolated hosted runs. Receipt reattachment finalized in PostgreSQL after a browser assertion timed out. |
| Seven-person hosted workflow | PASS | Seven distinct Clerk development accounts used the staging API and Supabase ledger. The independent restaurant bill oracle, zero-sum balances, repeated and revoked invites, browser multi-payer submission, offline write rejection, refresh and sign-out passed in the focused hosted run. |
| Advanced expense edit | PASS | Chrome changed the total and two payer contributions, switched to a percentage split, and saved. A second Clerk session read the exact allocations and PostgreSQL contained two revisions. |
| Group lifecycle | PASS for tested workflows | A desktop administrator transferred ownership. The successor archived the group in mobile emulation, navigated through the archived group list and restored it. The former owner left, and the last administrator was prevented from leaving. PostgreSQL confirmed the final roles, retired invite and retained expense. An expense edit was denied while archived. |
| PWA eligibility and offline navigation | PASS locally, BLOCKED on protected staging | A disposable Chrome profile on the standalone build reported zero installability errors. It verified root worker scope, public-only caches, a failed offline mutation, fallback navigation and online recovery. Vercel protection redirects credential-free offline-shell requests in staging. Physical-device installation and public HTTPS checks remain open. |

The temporary browser automation credential was revoked after testing. Disposable Clerk accounts were removed. Test ledger records and receipt objects are isolated in the free preview project and are excluded from production migration.

## Security verification

- The second independent review drove fixes to atomic group changes, invite authorization, settlement reads, archived reversals, cursor scoping and push subscription ownership. Existing signed receipt URLs remain bounded by their expiry if a storage cleanup request fails. Staging exercise covered receipt replacement and removal. A live provider-outage recovery drill remains open.
- `pnpm --filter @spenza/api test:coverage:ledger` passed 261 tests and measured 50.34% line and 81.26% branch coverage across the selected modules. Expense service measured 90.93% lines and 81.75% branches, and the split engine measured 96.72% lines and 94.64% branches. Repository coverage is mostly supplied by the separately recorded PostgreSQL journeys.
- The production dependency audit fell from eight moderate and one low advisory to three moderate advisories after same-major parser and expansion updates. Remaining advisories concern the legacy Google storage UUID dependency and the lint tooling's minimatch dependency. The replacement uses Supabase storage. [UUID advisory](https://github.com/advisories/GHSA-w5hq-g745-h8pq), [minimatch advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249), [second minimatch advisory](https://github.com/advisories/GHSA-c859-jr93-m5j4).

## Deployment and rollback gates

- On 15 December 2026, PostgreSQL 18.4 replay applied all five migrations to a disposable schema. Migration status was current, a second apply was a no-op, and the Prisma model comparison reported no drift. The production run used only the separate empty Supabase project and verified the limited application's ledger access and lack of schema and migration privileges. See the [migration runbook](DATABASE_MIGRATION_RUNBOOK.md).
- A temporary Vercel sign-in-protected alias was moved between two ready staging deployments and then removed. The existing public web rollback reference is `dpl_GAvAuVKdTC6FY9nBBe44DvXZ4D7U` on project `spenza`. It retains the existing legacy API dependency, which returns HTTP 500. Before any public switch, record the production-ready API and web candidates and their compatibility. [Vercel Hobby rollback procedure](https://vercel.com/docs/deployments/rollback-production-deployment).
- Provision and verify the Clerk production instance, deploy a candidate without assigning the public domain, and meet the critical gates recorded in the [feature verification matrix](FEATURE_VERIFICATION_MATRIX.md). Use genuine production signup, verification, password login and independent sessions for final acceptance, and use purpose-made production accounts for the post-promotion smoke tests.
