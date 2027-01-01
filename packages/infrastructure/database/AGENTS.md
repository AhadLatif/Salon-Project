# packages/infrastructure/database

Read [backend contract §8](../../../.agents/rules/backend-engineering-contract.md#8-database-migrations--cross-branch-re-sequencing-invariants) before changing schema or migrations.

- Schema change: `pnpm db:generate <name>` → `pnpm db:migrate`. Never `db:push` on a shared database.
- After a merge or re-sequencing: `pnpm --filter @salon/database exec vitest run tests/migration-integrity.test.ts` and `pnpm --filter @salon/database db:verify`.

