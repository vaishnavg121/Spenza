# Spenza production launch

## Release status

**Spenza is live at [spenza-nu.vercel.app](https://spenza-nu.vercel.app).** On 16 December 2026, Vercel promoted the new web deployment after live Clerk registration, password sign-in, and two-account financial verification. The production API and database run on Vercel Hobby and Supabase Free.

| Item | Verified state |
| --- | --- |
| Starting commit | `b325b0d9810b930af6babdcf8e9b7fff3e0f14b1` on local and live GitHub `main` |
| Working branch | `codex/spenza-production-revival` |
| Production web | [Spenza public site](https://spenza-nu.vercel.app) resolves to ready deployment `dpl_ApJ82rYyiu57B214G2nNyaC2WcZh`, source `b283ea92434617c1a31d59c13bea7849b630aeda`. It adds the offline recovery fix to the accepted initial public deployment `dpl_D2zpcgyw88Xf5R5N3ztuQUXBMXpm`, source `3f9a160`. |
| Existing API | `https://spenza-api-qe6apliefq-el.a.run.app`, Cloud Run `asia-south1`, `/health` returned HTTP 500, 2026-12-13 |
| Staging web | [Spenza protected preview](https://spenza-revival-preview-raptors3.vercel.app), project `spenza-web-preview`, Vercel staging `dpl_4nLxBczd52NoC2BYCAkmLXcsaLMY`, source `a0ea4a9`. |
| Staging API | [Protected Vercel API](https://spenza-api-preview-raptors3.vercel.app), Express in Mumbai on Node 24, deployment `dpl_6xDuUhZHdmJ8Q8rxKK1KruR8S1PA`, source `a0ea4a9`. |
| Database | Separate Supabase Free Mumbai projects `spenza-preview-data` and `spenza-production-data`. Both use a private `spenza` schema and a dedicated limited pooled runtime role. Production had zero users, groups, expenses, settlements and receipts immediately after applying all five migrations. The legacy Google Cloud database and backups remain preserved with billing suspended. |
| Receipt storage | Separate private staging and production `spenza-receipts` buckets, each with a 10 MiB limit and JPEG, PNG and WebP support. Live production verified signed upload, byte-for-byte view, member removal denial, and uploader removal. |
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
| R2 authentication and account | Verified primary Clerk email is required for identity resolution. Account session transitions discard private query data. Mobile profile persistence and ordinary staging signup, email verification and password sign-in passed. Two disposable accounts verified genuine codes in production Clerk with an isolated browser build, and both passed ordinary password sign-in. One completed password recovery. After promotion, the public browser journey verified signup, delivered email, sign-out and password sign-in for a fresh account. Google OAuth is disabled in production. |
| R3 feature and financial verification | Four split methods with two payers, independent exact allocations, single-unit rounding, invalid allocation atomicity, idempotent replay, PostgreSQL persistence, cross-account denial, concurrent edit, void, partial repayment, reversal and seven-person zero sum passed locally. Protected staging verified the core split and settlement flows, advanced expense editing, friend requests, private receipt removal and reattachment, and read models. Full failure injection remains open. |
| R4 UI and UX | Refined the public site, added privacy and terms pages, corrected the signup link, added currency-aware search, built-in profile avatars, a multi-payer creation form and appearance selection. Public navigation and overflow passed from 320px to 1920px. Broader authenticated interaction and physical-device audits are open. |
| R5 PWA, performance and accessibility | Public HTTPS passed service-worker registration, manifest checks, cache exclusions, offline navigation and recovery in desktop Chrome and mobile Chrome emulation. A real desktop Chrome installation opened a standalone window and recovered the original protected URL after reconnection. An existing installation waited for explicit refresh during rollout. On the standalone build, financial mutations rejected offline without queueing for reconnect. Physical mobile installation and full WCAG and performance acceptance remain open. |
| R6 Vercel and backend | Protected staging deployed. Direct API health and PostgreSQL readiness returned 200. Requests without a Clerk session returned 401 through the web relay. [Deployment guide](DEPLOYMENT.md). |
| R7 security and launch acceptance | Independent reviews found currency drift, offline replay, receipt signing and deletion gaps, missing Clerk authorized-party enforcement, and preview relay header and body handling gaps. The approved-origin token passed and a different origin allowlist denied it. The latest production dependency audit has zero critical, zero high and three moderate advisories. Web Push stays disabled pending subscription ownership, retry and concurrency verification. Public core smoke passed. The exhaustive matrix retains remaining coverage gaps. |

## Current local evidence

| Check | Result | Scope |
| --- | --- | --- |
| Frozen install, lint, typecheck, Prisma generation and validation, API and web builds | PASS | Node 24.19.0, pnpm 11.16.0, Next.js 16.4.5, Prisma 5.22.0 |
| Automated regression suites | PASS | 263 API tests and 47 web tests. Two post-cutover API tests extend financial invariants across the supported integer range. |
| GitHub CI | PASS | [Hosted build revision](https://github.com/vaishnavg121/Spenza/actions/runs/49117871319), [relay hardening revision](https://github.com/vaishnavg121/Spenza/actions/runs/49360401014) and [production web candidate revision](https://github.com/vaishnavg121/Spenza/actions/runs/49647605790). |
| Vercel packaging | PASS | Hosted Express build and database readiness verified the packaged Linux Prisma engine. Deployment sources were archived from committed files and inspected for local environment files before upload. |
| Compiled API | PASS | Both local runtime configurations returned 200 for liveness and PostgreSQL readiness and 401 for a signed-out profile request. |
| Standalone public browser smoke | PASS | The audited build passed all 20 tests across Chrome, mobile Chrome emulation, Edge, Firefox and Playwright WebKit. |
| Responsive public browser checks | PASS | Navigation, keyboard installation help and overflow checks at 320, 360, 390, 412, 480, 768, 1024, 1366, 1440 and 1920 CSS pixels. Desktop and mobile screenshots captured locally. |
| Tracked-history credential screening | PASS for the targeted patterns | Matched credential-shaped strings in vendored Prisma setup examples. No application Clerk secret, GitHub token, Google API key, private key or live database connection was identified by this limited scan. |
| Public production smoke | PASS for covered workflows | Real public email signup and password login, two-account ledger and receipts, signed-out dashboard protection, and desktop and mobile-emulated PWA passed. The final hotfix passed 23 browser checks, with two Chromium-only offline cases skipped on Firefox and WebKit. |

The multi-user staging fixture uses ticket-based sessions for development accounts. Separate browser tests completed ordinary password sign-in on an existing disposable account and normal registration on a generated staging deployment. A real email code arrived in a private test inbox and verification opened the dashboard. The isolated production web build exercised the public forms against live Clerk using disposable production identities, genuine email codes and ordinary passwords. The production build pins Clerk’s JavaScript and UI versions on jsDelivr because the production proxy returned HTTP 404 for the corresponding package assets.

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
| PWA eligibility and offline navigation | PASS locally and on public HTTPS, BLOCKED on protected staging | A disposable Chrome profile on the standalone build reported zero installability errors. It verified root worker scope, public-only caches, a failed offline mutation, fallback navigation and online recovery. Vercel protection redirects credential-free offline-shell requests in staging. Physical-device installation remains open. |

The temporary browser automation credential was revoked after testing. The seven-account staging fixture was removed. Staging test ledger records and receipt objects are isolated in the free preview project and were excluded from production migration.

## Public production evidence

- Vercel’s public alias matches the recorded web deployment. `/`, `/signup`, `/login`, `/__clerk/v1/environment`, `/manifest.webmanifest`, `/sw.js`, and `/offline` returned HTTP 200 over HTTPS. The production API reported PostgreSQL ready.
- After promotion, a new disposable browser account completed ordinary signup, verified a code delivered to its private mailbox, signed out, and logged in with the same password. A separate new-device attempt on another disposable identity encountered Clerk's email verification rate limit. Two independently authenticated production Clerk sessions loaded the public dashboard and resolved to distinct, email-verified users.
- The second user was denied access to the new private group before accepting an invitation. A ₹15.00 expense split into two ₹7.50 allocations, the same idempotency key returned the original expense, and a ₹7.50 settlement restored both balances to zero. The settlement notification went only to its recipient. Dashboard, activity, INR search, and group analytics returned the committed data.
- The uploader signed a PNG upload to the private production Supabase bucket. The second member retrieved identical bytes through an authorized signed URL and was denied removal. The uploader removed the receipt, and the member then received 404. The QA groups were archived through the normal group API to preserve the ledger audit trail.
- Desktop Chrome and mobile Chrome emulation verified public service-worker control, public-only cache entries, the protected route redirect, offline fallback and recovery. The installed Chrome PWA exposed a stalled Retry Connection action on a cold offline load. The promoted fix uses a native current-page link and bumps the precache to `spenza-pwa-v3`. An existing installation waited for **Refresh now**, then activated the replacement worker and removed the old cache. A fresh standalone installation passed sign-in navigation, cold offline fallback and retry to the original URL with its query preserved, and was uninstalled. The final public run passed 20 general browser checks and three Chrome, mobile-emulated Chrome and Edge offline retry checks. [Hotfix CI](https://github.com/vaishnavg121/Spenza/actions/runs/49655343262).
- Four production and one staging disposable Clerk identities and the temporary mailboxes were removed. Archived QA ledger history remains isolated to its test groups. The temporary Vercel automation credential used for protected hotfix verification was revoked.

## Security verification

- The second independent review drove fixes to atomic group changes, invite authorization, settlement reads, archived reversals, cursor scoping and push subscription ownership. Existing signed receipt URLs remain bounded by their expiry if a storage cleanup request fails. Staging exercise covered receipt replacement and removal. A live provider-outage recovery drill remains open.
- `pnpm --filter @spenza/api test:coverage:ledger` passed 263 tests and measured 50.34% line and 81.87% branch coverage across the selected modules. Expense service measured 90.93% lines and 81.75% branches, and the split engine measured 96.72% lines and 96.49% branches. The new tests check weighted rounding and exact splits up to PostgreSQL's maximum supported integer, and replay suggested settlements and their reversals across 144 two-payer ledger cases. Repository coverage is mostly supplied by the separately recorded PostgreSQL journeys.
- The production dependency audit fell from eight moderate and one low advisory to three moderate advisories after same-major parser and expansion updates. Remaining advisories concern the legacy Google storage UUID dependency and the lint tooling's minimatch dependency. The replacement uses Supabase storage. [UUID advisory](https://github.com/advisories/GHSA-w5hq-g745-h8pq), [minimatch advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249), [second minimatch advisory](https://github.com/advisories/GHSA-c859-jr93-m5j4).

## Deployment and rollback gates

- On 15 December 2026, PostgreSQL 18.4 replay applied all five migrations to a disposable schema. Migration status was current, a second apply was a no-op, and the Prisma model comparison reported no drift. The production run used only the separate empty Supabase project and verified the limited application's ledger access and lack of schema and migration privileges. See the [migration runbook](DATABASE_MIGRATION_RUNBOOK.md).
- A temporary Vercel sign-in-protected alias was moved between two ready staging deployments and then removed. The immediate hotfix rollback is `dpl_D2zpcgyw88Xf5R5N3ztuQUXBMXpm`, the initial release that passed production authentication and finance. The pre-launch legacy web deployment `dpl_GAvAuVKdTC6FY9nBBe44DvXZ4D7U` depends on a legacy API that returns HTTP 500. Keep the additive schema and its data on a web-only rollback. [Vercel Hobby rollback procedure](https://vercel.com/docs/deployments/rollback-production-deployment).
- The promoted web deployment and production API were tested together on the public web origin. The [feature verification matrix](FEATURE_VERIFICATION_MATRIX.md) records remaining broader acceptance scenarios separately from the public smoke results.
