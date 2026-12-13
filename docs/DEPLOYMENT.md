# Spenza deployment architecture

## Selected topology

Reuse the existing Vercel project for Next.js and Cloud Run for the Express API. This preserves the API runtime, existing PostgreSQL data, and private receipt storage. Authentication stays with Clerk. Notification processing uses a separately scheduled authenticated Cloud Run job once verified.

| Component | Discovered resource and status |
| --- | --- |
| Public web | Existing Vercel project `spenza`, root `apps/web`, Node `24.x`, at https://spenza-nu.vercel.app. The old landing page returned HTTP 200. |
| API | Cloud Run `spenza-api` in `asia-south1` at https://spenza-api-qe6apliefq-el.a.run.app. The existing endpoint returned HTTP 500 on /health. |
| PostgreSQL | Existing `spenza-db`, PostgreSQL 18, zonal `db-custom-1-3840` and 10 GB SSD. The instance is suspended. Backups and PITR are enabled in its settings. |
| Receipts | Existing private-storage target `spenza-receipts-prod`. Signing, public-access prevention, and CORS remain to be verified. |
| Secrets and scheduled jobs | Keep backend secrets in Secret Manager. Confirm the runtime identity and provision or reuse a migration and notification worker identity only after the project is available. |

Google Cloud billing is disabled for `spenza-504615`, and Artifact Registry returns `BILLING_DISABLED`. No infrastructure has been upgraded or provisioned. The suspended database blocks an end-to-end release. Vercel's [Hobby plan](https://vercel.com/docs/plans/hobby) has no base charge for eligible personal use. The actual Vercel plan and Google Cloud invoice were not verified. Price the existing database's Mumbai compute, memory, storage, backups, and transfer against [Cloud SQL pricing](https://cloud.google.com/sql/pricing) before requesting approval to re-enable paid services.

## Vercel settings

Keep the existing project and its repository connection to `vaishnavg121/Spenza`. Use the `apps/web` root with access to the monorepo workspace and Node 24.x. The committed Vercel config invokes Corepack to select pnpm 11.16.0, performs a frozen install, generates the Prisma client for the remaining legacy friends actions, and builds the web app. Verify build logs for the runtime and package manager during the first preview. [Vercel package manager documentation](https://vercel.com/docs/package-managers).

- Use `main` as the intended production branch. Keep the revival branch separate until the acceptance gate is satisfied.
- Configure the preview against an isolated backend, a development or staging Clerk instance, and a separate PostgreSQL database. The existing Vercel environment listing had no preview publishable key.
- Set the matching `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and server-only `CLERK_SECRET_KEY` for each scope. Verify the supported authentication methods, domain configuration and callback URLs. Use `NEXT_PUBLIC_API_URL` for the matching HTTPS API. Add `NEXT_PUBLIC_VAPID_PUBLIC_KEY` when Web Push is configured.
- The legacy friends actions still use server-side Prisma. Until that path moves into Express, Vercel needs a matching server-only `DATABASE_URL` for those actions. Keep browser bundles and service-worker caches free of database configuration.
- Set backend production and preview origins explicitly. Use allowed origins on Cloud Run and the receipt bucket. Include the signed `x-goog-content-length-range` and `x-goog-if-generation-match` upload headers in the bucket's approved CORS policy.

## Backend settings

Use the existing Cloud Run service with explicit `DATABASE_URL`, `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, `GROUP_INVITE_SECRET`, `ALLOWED_ORIGINS` and `RECEIPTS_BUCKET_NAME`. Configure `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` for push delivery. Separate the runtime, schema migration, storage signing, and notification worker permissions.

The manually dispatched GitHub workflow can stage a verified, digest-pinned Cloud Run image from the existing registry without sending production traffic to it. Confirm Workload Identity Federation and GitHub secrets before using it. No SemVer tag triggers Cloud Run deployment. Web deployment uses Vercel. Schema changes use the separately approved [migration runbook](DATABASE_MIGRATION_RUNBOOK.md).

## Promotion and rollback

1. Confirm costs and authorization before re-enabling billing. Once the existing database is accessible, verify its backup freshness and restore it to an isolated environment to rehearse and reconcile the full schema history.
2. Verify the existing service and storage configuration. Stage backend changes without production traffic. Verify process liveness and real database connectivity before connecting a preview.
3. Deploy the Vercel preview. Review free and paid usage, Clerk settings, CORS, private uploads, push delivery, account isolation, and end-to-end browser results.
4. Obtain approval for any production migration after reviewing current schema history, reconciliation, backup evidence, and rollback. Apply that migration via the dedicated migration identity.
5. Record the old Vercel deployment and Cloud Run revision. Promote only an accepted compatible pair. Repeat production smoke tests using disposable accounts and designated groups.
6. On rollback, restore the previous compatible Vercel deployment and Cloud Run traffic allocation. If the service-worker release caused the regression, publish the compatible worker under a new cache version. Preserve additive database changes during a code rollback and follow the migration runbook for recovery decisions.

No preview or production promotion has been exercised for this revival.
