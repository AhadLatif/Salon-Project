# AGENTS.md — Salon Platform

pnpm/Turborepo monorepo: a multi-tenant salon platform (`apps/api`, `apps/web`, `packages/*`) and a consumer
marketplace. Use `pnpm`. Scripts live in [package.json](package.json); setup in [README.md](README.md).

## Commands

- `pnpm check` — typecheck, Biome, dependency-cruiser, design, frontend and agent-config guards.
- `pnpm test` — all tests, serially. DB-backed suites use the configured `POSTGRES_PORT`.
- Module work needs both. Folder-specific checks are in nested `AGENTS.md` files.

## Precedence

Safety and tool constraints, then the user's current instructions, then this file. Within a domain, the matching
rule in `.agents/rules/` controls, then a workflow, then a skill. `docs/` is reference knowledge. State any conflict
and apply the higher source.

## Where to look

- **Backend** (`apps/api`, `packages/modules`, database): [backend contract](.agents/rules/backend-engineering-contract.md).
- **Frontend** (`apps/web`, `packages/ui`): [apps/web/AGENTS.md](apps/web/AGENTS.md) lists the frontend rules and checks.
- **Imported skills**: choose with [imported-skill-selection](.agents/rules/imported-skill-selection.md).
- **Module slice**: [build-module](.agents/workflows/build-module.md). Verifying an existing module: [test-module](.agents/workflows/test-module.md).
- **Fresha or another external API**: [source-of-truth](.agents/skills/source-of-truth/SKILL.md). Verify endpoints,
  fields, permissions, lifecycle states, rate limits, pagination, retries and webhooks against the source.
- **Interaction, network or server-load changes**: [readable code and performance](docs/90-shared/20-engineering/02-readable-code-and-performance.md).

## Architectural invariants

- `req.body` and request headers are read only in `apps/api` controllers.
- SQL lives only in `packages/infrastructure/database` or `packages/modules/*/infrastructure/repositories`.
- Business logic lives in `packages/modules/*/application/use-cases`; pure invariants in `domain/policies`.
- Domain entities live only in `packages/modules/*/domain/entities`.
- Modules never write another module's tables. Cross-module reads go through ports (backend contract §6).
- Money: `numeric(10,2)` in storage, validated decimal strings at the API boundary, integer minor units for
  arithmetic. See the [payment amount service](packages/modules/payment/src/domain/services/payment-amount.ts).
- Schema changes go through `pnpm db:generate` → `pnpm db:migrate`, never `db:push`
  ([database guide](packages/infrastructure/database/AGENTS.md)).

## Git

Never run a mutating Git command (commit, push, merge, rebase, reset, restore, clean, discarding checkout or switch,
`branch -D`) without the user's explicit approval of the command and diff. Read-only commands may run freely.
Details: [git-workflow](.agents/rules/git-workflow.md).

## Working style

The maintainer is learning from this codebase: briefly explain non-obvious decisions and keep code understandable.

## Local knowledge

`docs/` and `.agents/` are machine-local (gitignored or excluded); if a linked file is missing, say so and continue
from code and rules. Start at the [documentation map](docs/00-start-here/00-README.md). Before picking up a
[backlog](docs/20-backend/30-implementation/BACKLOG.md) item, verify it against mounted routes, module code and
integration tests. When editing `docs/`, follow the [documentation policy](docs/90-shared/30-templates/00-how-docs-work.md).
When adding, changing or retiring an agent rule, record Failure / Why / Outcome in [.agents/RATIONALE.md](.agents/RATIONALE.md).
