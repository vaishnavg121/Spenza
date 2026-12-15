# Database Migration Runbook

## Supabase migration and restore

The replacement uses Supabase Free in a private `spenza` schema. Rehearse with an isolated preview project and use a separate project for production. Obtain the owner's explicit production migration approval after verifying existing-data recovery or documenting explicit authorization to start a fresh ledger.

1. Confirm the destination project, schema, and credentials. Use a migration role and a direct or session-pooled TLS connection for Prisma migrations. Configure `schema=spenza` on that connection. Configure the Express runtime with its separate limited transaction-pooled connection. Source both connections from protected environment settings.
2. Preserve the previous ledger and receipt objects. Before any changes to an existing production schema, export the schema and its data with `pg_dump` and copy the private receipt objects with their keys. Store both exports in an authorized protected location. Verify a restore to an isolated project and record the backup time, migration state, and verification results.
3. Reconcile `_prisma_migrations` and schema objects on an isolated restore using the migration history guidance below. On an empty destination, run `pnpm --filter @spenza/web exec prisma migrate deploy` with the isolated migration connection. Follow with `pnpm --filter @spenza/web exec prisma migrate status`. Run production migrations only from an approved migration runner using the protected production connection.
4. Reconcile user and membership history, expenses, payer contributions, split allocations, settlements and reversals, attachment references, and per-currency balances. Rehearse the legacy minor-unit backfills on an isolated restore if needed. Confirm API readiness and run browser acceptance against the migrated preview before requesting promotion.
5. Record the last compatible web and API deployment IDs before routing traffic to the new versions. If an application regression occurs, restore compatible aliases and retain additive migrations. If database recovery is needed, pause writes, restore the verified export to an isolated database, reconcile its data and receipt objects, and obtain approval before redirecting production traffic.

### Authorized empty-ledger launch

The 15 December 2026 launch preparation used the owner-authorized empty Supabase Free project `spenza-production-data`. The separate staging project and suspended Google Cloud database contain their own data. The new `spenza` schema and production bucket started empty.

- Confirm the environment-specific Supabase project reference, the migration role's TLS session pool, and the absence of a Spenza schema. Abort on any unexpected existing schema and inspect migration history before retrying.
- From disposable PostgreSQL, run the five migration files in order, run status, apply again, and compare the resulting Prisma model. Keep the migration files and the empty-ledger evidence with the release record.
- On production, apply with the provisioning identity and confirm the five successful history rows plus zero users, groups, expenses, settlements and receipt rows. Verify that the separate transaction-pooled application role has ledger permissions and lacks schema-creation and migration-table permissions. Bind only the limited application identity to the production API project.
- Rehearse traffic recovery on a temporary, protected staging alias. Before promotion, record both candidate deployment IDs and the previous web deployment. To recover public routing on Hobby, use immediate-previous-deployment rollback and check liveness, auth and readiness against the restored environment. Retain the new additive schema if routing is rolled back. Any data created after launch requires a fresh logical export and private object inventory before further database migration. [Vercel rollback procedure](https://vercel.com/docs/deployments/rollback-production-deployment).

## Legacy Cloud SQL procedure

## Overview
This runbook covers the exact sequence of steps to safely execute database schema migrations and data backfills for the Spenza production database in Google Cloud SQL.

**CRITICAL: Never execute migrations directly from a local machine using production credentials.**

## Prerequisites
1. Dedicated Cloud Run Job (`spenza-db-migrate`) with access to the Cloud SQL database and Secret Manager (`DATABASE_URL`).
2. Confirmed successful point-in-time backup in Google Cloud SQL.

## Migration Sequence

### 1. Pre-Migration Checklist
- [ ] Notify users of maintenance window if applicable.
- [ ] Verify point-in-time recovery is active in Cloud SQL.
- [ ] Take a manual backup of the `spenza` production database.
- [ ] Obtain explicit approval for the migration after documenting the backup, expected changes, reconciliation, and rollback path.

### Migration history reconciliation

`20260807000000_initialize_legacy_schema` recreates the schema from the commit immediately before the original Clerk identity migration. It is intended for empty databases. The original applied migration files retain their original content.

For an existing installation, first inspect `_prisma_migrations` and compare the actual schema in an isolated restore. If the legacy schema is already present, verify its objects and record the baseline as applied using Prisma's `migrate resolve --applied 20260807000000_initialize_legacy_schema` under the approved migration identity. Do not execute the baseline DDL against an existing schema. If any other migration's changes already exist without a corresponding history entry, reconcile those changes and verify SQL checks and indexes before marking that migration as applied. Stop if the schema or data do not reconcile.

`20261213110000_add_receipts_and_notification_delivery` adds the receipt, push subscription, and outbox tables represented by the current application. Verify these objects and their indexes before deployment when an older environment may have created them with schema sync.

### 2. Additive Migrations Execution
The migration chain preserves existing rows and retains the historical financial checks. Rehearse the exact deployment sequence against isolated PostgreSQL before applying it to a live database.

Execute the migration using the dedicated Cloud Run Job:
```bash
gcloud run jobs execute spenza-db-migrate --project=spenza-504615 --region=asia-south1 --wait
```
*Note: The job should run `pnpm --filter @spenza/web exec prisma migrate deploy`.*

### 3. Backfill Execution (Post-Migration)
After the schema is updated, additive `BIGINT` columns will be `NULL`. A guarded backfill must be executed.

1. Connect to the Cloud SQL database using Cloud SQL Auth Proxy or a secure bastion.
2. Execute the expense backfill:
   ```bash
   psql -h 127.0.0.1 -U postgres -d spenza -f apps/web/prisma/scripts/backfill-expense-minor-units.sql
   ```
3. Execute the settlement backfill:
   ```bash
   psql -h 127.0.0.1 -U postgres -d spenza -f apps/web/prisma/scripts/backfill-settlement-minor-units.sql
   ```

### 4. Verification
Run the following SQL queries to reconcile data:
```sql
-- Verify no orphaned nulls remain
SELECT COUNT(*) FROM "Expense" WHERE "totalMinor" IS NULL AND "voidedAt" IS NULL;
SELECT COUNT(*) FROM "Settlement" WHERE "amountMinor" IS NULL AND "status" = 'COMPLETED';
```

### 5. Rollback Strategy
If the migration fails or data verification uncovers anomalies:
1. Since the migrations are purely additive (adding columns/tables), the older Next.js web application will remain functional. 
2. If schema corruption occurs, restore the Cloud SQL database to the exact timestamp of the manual backup taken in Step 1.
3. Restore traffic to the previous compatible API Cloud Run revision and Vercel frontend deployment.
