# Spenza deployment architecture

## Free hosting decision

The owner chose to keep Google Cloud billing disabled. The replacement uses the verified Vercel Hobby team for Next.js and Express, and targets Supabase Free in Mumbai for managed PostgreSQL and private receipt objects. Clerk remains the identity provider.

| Service | Configuration and state |
| --- | --- |
| Web | Existing Vercel project `spenza`, `apps/web`, Node 24.x, at [spenza-nu.vercel.app](https://spenza-nu.vercel.app). The hosted page is from the original deployment. |
| API | Vercel Hobby project `spenza-api` created with Express, Node 24.x, `apps/api`, and monorepo files enabled. The isolated preview environment still needs data-provider configuration before deployment. |
| PostgreSQL and receipts | Supabase Free, Mumbai. The Marketplace returned an explicit user terms-acceptance step before allowing provisioning. Use separate preview and production projects and private buckets. |
| Identity | Developer Clerk instance for isolated preview. A corresponding production instance and its production-domain sign-in flows require verification before promotion. |
| Legacy data | The Google Cloud SQL PostgreSQL 18 instance `spenza-db` is suspended, billing remains disabled, and the existing Cloud Run API returns HTTP 500. Preserve the legacy database and the GCS bucket. Their data and backup contents could not be inspected or copied. |

Vercel Hobby has no base charge for eligible personal use. Supabase Free includes two active projects per eligible account, 500 MB of database storage and 1 GB of object storage per project. Inactive projects can pause after one week, and provider backups and point-in-time recovery are unavailable on the free plan. Plan for authorized exports of application data and receipts. Check capacity through real usage. [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Supabase pricing](https://supabase.com/pricing).

## Preview deployment

1. Complete the [Supabase Marketplace terms step](https://vercel.com/raptors3/~/integrations/accept-terms/supabase?source=cli). Create a Free project in Mumbai and connect it to the API preview environment only. Keep provider credentials server-side.
2. Use a dedicated private PostgreSQL schema such as `spenza` outside Supabase’s exposed API schemas. Apply checked-in migrations to an empty disposable preview database using the migration connection. Configure the runtime with a pooled connection and a dedicated database role. Use a small connection limit per Vercel function instance. Use the [migration runbook](DATABASE_MIGRATION_RUNBOOK.md) for an existing database.
3. Create a private `spenza-receipts` bucket with a 10 MiB upload limit and allowed MIME types `image/jpeg`, `image/png`, and `image/webp`. Verify browser signed upload, five-minute signed read, and receipt removal with an outstanding upload URL. Removal replaces receipt bytes with a small blank image at the original key to block outstanding create-only upload credentials. Clean up those placeholders only after the provider's upload credentials have expired. [Supabase signed upload lifetime](https://supabase.com/docs/reference/javascript/storage-from-createsigneduploadurl).
4. Configure the API preview with `DATABASE_URL`, `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, `GROUP_INVITE_SECRET`, `ALLOWED_ORIGINS`, `RECEIPTS_STORAGE=supabase`, `RECEIPTS_BUCKET_NAME`, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Use the matching Clerk development instance and exact web preview origins. The list drives both CORS and Clerk authorized-party checks. Verify cross-origin preflight with the preview's Vercel Deployment Protection settings.
5. Deploy the API as a Vercel preview from the committed source. A Windows build in the developer checkout included a local environment file while tracing Express dependencies. Use Vercel environment variables and deploy from a clean checkout of the release commit. Verify `/health` and `/health/ready`. Corepack selects pnpm 11.16.0, generates Prisma with the Linux OpenSSL 3 engine, and builds the shared contracts before Vercel packages the Express function. [Vercel file exclusions](https://vercel.com/docs/deployments/vercel-ignore).
6. Deploy the web preview on the existing project using the revival branch, `apps/web`, and matching development Clerk values. Configure `NEXT_PUBLIC_API_URL` to the API preview. The frontend has no direct application database access. Check public and authenticated browser journeys, provider receipts, DB persistence, and CORS. [Express on Vercel](https://vercel.com/kb/guide/ship-a-express-app-on-vercel) · [Vercel package managers](https://vercel.com/docs/package-managers) · [Clerk deployment environments](https://clerk.com/docs/guides/development/managing-environments).

## Release gates and rollback

- Keep production-scoped data separate from preview. Before touching a production database, reconcile available legacy records, confirm backups or accept a fresh-ledger cutover explicitly, and obtain the owner’s separate migration approval. A new database must never be presented as an import of the suspended database.
- Obtain an accepted, connected preview before promotion. Confirm ordinary Clerk login, sign-up and recovery in addition to ticket-based test sessions. Verify Google OAuth if enabled.
- Repayment notifications are committed with the settlement and appear in-app independently of a worker. Web Push remains unconfigured pending account-switch and hosted delivery verification. Push delivery requires VAPID keys on the API and a separately scheduled worker. Verify scheduling frequency and quotas before enabling it.
- Vercel had no Git link on the existing web project when inspected. Connect the authorized GitHub repository only after preview environment variables and deployment gates are in place. Keep `main` as the eventual production branch. The older Cloud Run workflow is a manually dispatched legacy path.
- Record the last compatible web and API deployment IDs before promoting both. Restore the compatible Vercel aliases on rollback, version service-worker caches forward if required, and preserve additive database migrations. Keep the previous ledger independently recoverable. A healthy API requires both process liveness and PostgreSQL readiness.
