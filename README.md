# NAASCONNECT Nigeria

NAASCONNECT is an in-progress member, institutional and administration platform for the National Association of Adventist Students and Associates in Nigeria. It is not yet approved as production-ready.

## Start here

1. Read [`docs/handover/NAASCONNECT_PROJECT_HANDOVER.md`](docs/handover/NAASCONNECT_PROJECT_HANDOVER.md) for the current maintainer guide and completion roadmap.
2. Read [`docs/operations/NAASCONNECT_EXECUTION_LEDGER.md`](docs/operations/NAASCONNECT_EXECUTION_LEDGER.md) before making changes; it records owner decisions, backups, migration and deployment rules, and ongoing work.
3. Use [`docs/NAASCONNECT_NIGERIA_COMPLETE_PROJECT_DOSSIER.md`](docs/NAASCONNECT_NIGERIA_COMPLETE_PROJECT_DOSSIER.md) as the historical V1 product baseline, alongside the current [architecture](docs/architecture/NAASCONNECT_Nigeria_System_Architecture_v1.0.md) and [approved decisions](docs/decisions/NAASCONNECT_Nigeria_Approved_Decisions_v1.0.md).

## Working baseline

The intended integration branch is `integration/naasconnect-cumulative`. GitHub's default branch is still `main`; confirm the branch and commit before starting work. Keep ordinary changes on the cumulative branch, and do not merge or delete older branches until their unique work has been accounted for.

The repository contains application code and migration sources, not proof of live state. Supabase is authoritative for the deployed schema and data; GitHub records the intended source; Vercel is authoritative for deployment state. Never apply or replay migrations based only on the files in this repository. Read [`supabase/migrations/README.md`](supabase/migrations/README.md) and the execution ledger before any database operation.

## Local development

Use Node.js 22, then install from the committed lockfile:

```bash
npm ci
npm run typecheck
npm run build
npm run test:e2e
```

Configure local environment variables using the handover guide. Do not commit credentials or production secrets. The Playwright suite requires Chromium; on a fresh Linux environment install it and its system dependencies with `npx playwright install --with-deps chromium`.

## Release status

The project still needs authenticated member/admin workflow tests, live database and authorization verification, resource-link resolution, and a verified deployment/rollback process. A successful build or public-route smoke check is not production acceptance. Deploy only the approved commit to the documented Vercel project after the execution ledger's release gates have been satisfied.
