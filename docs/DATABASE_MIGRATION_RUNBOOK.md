# Database Migration Runbook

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
