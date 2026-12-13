# Spenza

Spenza is being developed incrementally as a responsive, PWA-first expense-sharing platform. The repository is a pnpm workspace, and the promoted Next.js application under `apps/web` remains the runnable product throughout the migration.

## Prerequisites

- Node.js 24 LTS
- pnpm 11.16.0 through Corepack

The repository's `.nvmrc` selects Node.js 24 for version managers that support it. The pinned pnpm version requires Node.js 22.13 or later. Corepack uses the exact version in `package.json`.

## Workspace layout

```text
apps/
  web/              Production web application (Next.js PWA)
  api/              Express API with Prisma/PostgreSQL, Clerk auth, idempotent workflows
  mobile/           Empty placeholder for future React Native app
packages/
  contracts/        Shared API contracts (Zod schemas)
  config/           Reserved shared runtime/build configuration
  eslint-config/    Shared ESLint configuration
  tsconfig/         Shared strict TypeScript configuration
```

## Commands

```bash
pnpm install --frozen-lockfile
pnpm dev:api
pnpm dev:web
pnpm build:api
pnpm build:web
pnpm lint
pnpm typecheck
pnpm test
pnpm prisma:validate
```

`pnpm test` runs the automated API and web suites and prints the current test counts. Run `pnpm --filter @spenza/web test:e2e` for the public-page and signed-out browser smoke tests. Set `PLAYWRIGHT_CHROMIUM_CHANNEL=chrome` to use an installed Chrome, or install Playwright's Chromium browser.

The [production launch record](docs/PRODUCTION_LAUNCH.md) tracks verified commands, live checks, and release gates. The optional `pnpm --filter @spenza/web test:e2e:isolated` exercise requires both local services, development Clerk keys, a matching **disposable** loopback PostgreSQL database, and `SPENZA_DISPOSABLE_DATABASE=1`. It uses `SPENZA_E2E_WEB_URL` and `SPENZA_E2E_API_URL` when the services run on alternate ports. It deletes only the Clerk accounts it creates and leaves the test ledger in the disposable database for inspection.

Local environment files remain untracked. The web application reads its local environment from `apps/web/.env*`; never commit secret values.

See `docs/MILESTONES.md`, `docs/PWA_REQUIREMENTS.md`, and `docs/revamp/WEB_PROMOTION_REPORT.md` for scope and migration status.
