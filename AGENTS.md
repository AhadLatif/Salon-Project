# AGENTS.md — Salon Platform Project Guide

This file gives AI agents (Cline, Copilot, Antigravity, etc.) the ground truth about this repository. Read it before making changes. It prevents agents from rebuilding what exists or violating the architecture.

## 0. How to Use This Repository's Agent System

This repository separates guidance into distinct architectural layers:
- `AGENTS.md` — Central entry point, repository ground truth, architecture map, and high-level invariant summary.
- `.agents/rules/` — Normative, domain-specific engineering rules and architecture contracts (frontend, backend, design, forms, responsiveness, git).
- `.agents/skills/` — Specialized procedures and tools used when a task matches a skill.
- `.agents/workflows/` — Explicit multi-step procedures for major activities (`/build-module`, `/test-module`, `/document-module`).
- `docs/` — Project knowledge, research, decisions, module flows, and history (local-only, non-version-controlled).
  - `docs/90-shared/10-decisions-history/bug-reports/` — Isolated daily bug reports and audit logs (`YYYY-MM-DD_<module>_audit.md`).
  - `docs/90-shared/10-decisions-history/iadr/` — Implementation learning and progression decision records (`DECISION-NNN-<Title>.md`).

### Domain Rules Catalog (`.agents/rules/`)

Before writing or modifying code, consult the matching normative contract in `.agents/rules/`:

| Domain | Rule Contract | Scope & Focus |
|---|---|---|
| **Backend** | [`backend-engineering-contract.md`](.agents/rules/backend-engineering-contract.md) | Fail-closed security, route hygiene, mutating vs query scoping, `:businessId`, defense-in-depth, pragmatic SOLID |
| **Frontend Architecture** | [`frontend-engineering.md`](.agents/rules/frontend-engineering.md) | Subtractive-first, pure derivation, no green-washing tests, no fake functionality, `pnpm frontend:guard` |
| **Frontend Production** | [`frontend-production-contract.md`](.agents/rules/frontend-production-contract.md) | Completed task vs screen, state ownership matrix, API boundary discipline, form lifecycles |
| **Design Language** | [`design-language.md`](.agents/rules/design-language.md) | Constitution wins over inspiration, token radii (`rounded-btn`), token colors/shadows, `pnpm design:guard` |
| **Forms & Validation** | [`form-validation-contract.md`](.agents/rules/form-validation-contract.md) | `zodResolver`, canonical normalization (E.164, native date), details unpacking, server-to-form error mapping |
| **Responsive Layout** | [`workspace-responsive-patterns.md`](.agents/rules/workspace-responsive-patterns.md) | Viewport breakpoints (`< md`, `md..< lg`, `≥ lg`), top headers, pill rails, tables vs cards, drawers |
| **Workspace Auth & UI** | [`authorization-ui.md`](.agents/rules/authorization-ui.md) | `useCapability`, centralized Owner bypass, `access.ts`, hide-don't-lock, `<PermissionGate>` redirects |
| **Git & Version Control** | [`git-workflow.md`](.agents/rules/git-workflow.md) | Strict explicit permission gate for mutating Git commands, atomic commits, `caveman-commit` format |
| **Skill Usage & Response Style** | [`skill-usage.md`](.agents/rules/skill-usage.md) | Caveman response style for every chat/task; design skills for UI and theme work |

### Installed Skills

Project skills live under `.agents/skills/`. Apply them as required by [`.agents/rules/skill-usage.md`](.agents/rules/skill-usage.md):
- `caveman` — concise response style for every new or continuing chat and every task.
- `ui-ux-pro-max` — UI/UX design and implementation guidance.
- `taste-skill` — art direction and visual quality guidance for website design.

The agent should not assume every Markdown file in `docs/` is a skill. Skills live under `.agents/skills/<skill-name>/SKILL.md`.

When a workflow or skill says to inspect project documentation, read the relevant files from `docs/` before deciding.

**Documentation policy (important — do not "fix" this):** `/docs/` is **intentionally local-only and NOT
version-controlled** (`.gitignore` → *"Documentation (Local Working Files)"*). That is a deliberate decision,
not an oversight. Because there is no git history inside `docs/`, **never silently overwrite**: record
decisions as new immutable records (supersede + link back), move wholesale-superseded docs verbatim to
`docs/99-history/` with a note in its `README.md`, and register every new decision in **both** its folder index
and `docs/90-shared/10-decisions-history/00-decisions-timeline.md`. Full rules:
`docs/90-shared/30-templates/00-how-docs-work.md`.

### Instruction Precedence

When instructions conflict:
1. Safety, security, platform/tool constraints win.
2. Explicit user instructions for the current task win.
3. This `AGENTS.md` applies repository-wide.
4. A matching rule in `.agents/rules/` controls that domain.
5. A matching workflow controls that activity.
6. A matching skill controls that specialized procedure.
7. `docs/` provides project-specific knowledge and context.
8. The `docs/90-shared/10-decisions-history/bug-reports/` and `docs/90-shared/10-decisions-history/iadr/` document meaningful bugs, post-mortems, and learnings.

Do not silently ignore conflicts — state the conflict and apply the highest-priority rule.

---

## 1. Project Overview

A **multi-tenant SaaS + B2C marketplace** for salons (Fresha-style). Built as a **pnpm monorepo** with **Turborepo**.

- **Backend:** Node.js + TypeScript + Express 5
- **Frontend:** Next.js (App Router) + React + Tailwind CSS + Radix UI + TanStack Query + React Hook Form + Zod
- **Database:** PostgreSQL + Drizzle (ORM)
- **Validation:** Zod (shared schemas, contract-first)
- **Auth:** JWT (stateless, 15 min) + opaque refresh tokens (stateful, hashed at rest, atomic CAS rotation)
- **API:** OpenAPI 3.1 generated from Zod schemas, served via Scalar UI at `/docs` in every module — and `/docs` at root for research/docs/task docs
- **Design System & Guard Rails:** Design Constitution (`packages/frontend-config/design-constitution.json`), Design Tokens (`packages/design-tokens`), Guard ratchets (`design:guard`, `frontend:guard`)

---

## 2. Monorepo Structure

```
apps/
  api/                          # Express API application (entry point, routes, middlewares)
    src/
      app.ts                    # Creates the Express app (middleware order matters)
      main.ts                   # Bootstrap entry
      server.ts                 # HTTP server
      bootstrap/                # env, shutdown
      config/                   # app config
      http/
        middlewares/            # error handling, not-found, logging, auth, tenant, branch
        routes/                 # health, docs, module mounting, composition root
      tests/                    # API integration tests
  web/                          # Next.js web application (Partner workspace, portals)
    src/
      app/                      # Next.js App Router (auth, partner workspace, portals)
      components/               # Layouts, navigation, dialog wrappers
      features/                 # Feature slices (services, staff, rbac, customer, etc.)
      lib/                      # API client, session management, money, form utilities
configs/
  typescript-config/            # Shared TS configs (base, app, library, test)
infrastructure/
  docker/                       # docker-compose (PostgreSQL, etc.)
packages/
  api-client/                   # Generated OpenAPI client, schemas, and types
  design-tokens/                # CSS variables, tokens, and Tailwind theme mapping
  frontend-config/              # Design constitution, frontend-guard baseline
  infrastructure/
    config/                     # @salon/config — env validation
    database/                   # @salon/database (Drizzle client, schemas, migrations)
    events/                     # @salon/events — EMPTY package (src/index.ts is 0 bytes; NO event bus)
    logger/                     # @salon/logger — structured logging
    validation/                 # @salon/validation — shared validation helpers
  modules/                      # Domain modules (identity, business, branch, service, staff, rbac, customer, appointment, payment, ...)
  shared/                       # @salon/shared — AppError, base repository, response utilities
  testing/                      # @salon/testing — test utilities, factories, test database helpers
  ui/                           # @salon/ui — shared UI primitives (Dialog, Sheet, TimePicker, DatePicker)
```

---

## 3. Module Architecture Pattern

```
packages/modules/<module-name>/src
  api/
    controllers/                # HTTP controllers (parse req.body, call use cases, respond)
    dtos/                       # Zod schemas for request validation
    docs/                       # OpenAPI registry (zod-to-openapi)
    middlewares/                # module-specific middleware (e.g. branch-scoped auth)
  application/
    ports/                      # Interfaces (repositories, services) — the contract inside the module
    use-cases/                  # Business logic classes with execute() method
    presenters/                 # Explicit allow-list of what leaves the module
  domain/
    entities/                   # Domain entity interfaces
    policies/                   # Pure invariant functions
  infrastructure/
    repositories/               # Drizzle implementation of ports
    services/                   # Concrete services (JwtService, TokenBuilderService)
  index.ts                      # Module factory: wires everything, exports router + expose
```

Pragmatic architecture rule: Existing modules may use Clean Architecture, Hexagonal, layered, or pragmatic patterns. **Do not assume every new module must use the same architecture.**
1. Inspect neighbouring/related modules.
2. Read relevant docs.
3. Identify the **simplest** architecture that fits the work.
4. Preserve **existing conventions** unless there is a concrete reason to change.
5. If your choice of architecture materially changes the design / is genuinely ambiguous, **stop and ask the user** before choosing.

### Core Rule: Top-to-Bottom Vertical Slices Only
All feature implementation, module creation, and teaching MUST strictly follow **Top-to-Bottom (Outside-In) Vertical Slicing**. Never implement horizontally across layers. For the exact procedure and feedback loop requirements, follow [.agents/skills/module-implementation/SKILL.md](.agents/skills/module-implementation/SKILL.md).

---

## 4. Module Lifecycle & Execution Phases

Build each module deliberately, one logical module and vertical slice at a time. Never rush or combine phases. Follow the `/build-module` workflow.

### Phase 1 — Understand & Plan
- Inspect existing code, tests, configuration, and docs.
- Determine dependencies and module order.
- Consult relevant Fresha/external behavior via `source-of-truth` skill.
- Identify security, concurrency, and operational edge cases. State what is out of scope.

### Phase 2 — Core Implementation (Vertical Slices)
- Follow **Top-to-Bottom Vertical Slicing** per [.agents/skills/module-implementation/SKILL.md](.agents/skills/module-implementation/SKILL.md).
- Keep business logic strictly at the app/domain boundary.
- Implement Fresha-style business logic and invariants (tenant isolation, duration checks, IDOR protection).
- **Money is never floating point.** It is stored as `numeric(10,2)` and declared by API schemas as a validated **decimal string** (e.g. `defaultPrice: z.string().regex(/^\d{1,8}(\.\d{1,2})?$/)`, payment `moneyString = z.string()`). Arithmetic happens in **integer minor units** inside `packages/modules/payment/src/domain/services/payment-amount.ts` — client payloads are strings, not cents.
- Comment standards: explain the *why* for non-obvious design decisions.

### Phase 3 — Review & Edge Cases
- Review logic, data boundaries, concurrency, and error paths via `security-review` skill.
- Fix meaningful edge cases *before* writing tests.

### Phase 4 & 5 — Tests, Integration & Refinements
- Use `testing` skill and `/test-module` workflow.
- Write minimal unit + API integration tests covering important business, concurrency, and failure edge cases.
- Run `pnpm check` and `pnpm test`. Fix real bugs discovered by tests.

### Phase 6 — Documentation (Gated)
- **Permission Gate**: STOP and ask the user for explicit permission before creating docs.
- When approved, follow `module-documentation` skill and `/document-module` workflow:
  - Write/update module flow docs (`docs/20-backend/30-implementation/10-workflows/<module>/BUSINESS_WORKFLOW.md`, `TECHNICAL_ARCHITECTURE.md`).
  - Create isolated daily bug audit in `docs/90-shared/10-decisions-history/bug-reports/YYYY-MM-DD_<module>_audit.md`.
  - Create learning decision record in `docs/90-shared/10-decisions-history/iadr/DECISION-NNN-<Title>.md`.
  - Update README indexes in both directories.

### Permission Gate — Module Boundaries
Never start the next module without explicit permission from the user.

---

## 5. Architectural Invariants (Do Not Violate)

- **`req.body` / request headers** ONLY in `apps/api/controllers`.
- **SQL queries** live ONLY in `packages/infrastructure/database` or `packages/modules/*/infrastructure/repositories`.
- **Business logic** in `packages/modules/*/application/use-cases`, plus **pure invariant functions** in `packages/modules/*/domain/policies`.
- **Domain entities** ONLY in `packages/modules/*/domain/entities`.

### Domain Model Contract (STRICT INVARIANT — see DECISION-008)
- **A domain entity is an `interface` describing a persisted shape, NOT a class.** It maps 1:1 onto its module's table columns — no derived, joined or defaulted values.
- **A `class` may live in `domain/entities/` ONLY if it owns a state invariant across operations** (e.g. a status FSM). It must be listed in `ALLOWED_ENTITY_CLASSES` in `apps/api/tests/entity-shape.test.ts` with a one-line justification, or the build fails. Never work around that guard.
- **Invariants live in `domain/policies/*.policy.ts` as pure functions** (e.g. `assertValidBranch(...)`), so they can be applied to a database row or to a prospective payload alike. Never fabricate a placeholder entity (dummy UUIDs, invented fields) merely to make a constructor validate.
- **Repositories MUST NOT cast rows** (`row as Entity`, `as BranchProps`, …). Name every field, or narrow a `jsonb` column explicitly. A cast disables the compiler exactly where schema drift happens.
- **What leaves the module is decided in `application/presenters/<module>.presenter.ts`**, an explicit allow-list — required because `api/` may not import `domain/` (`api-cannot-depend-on-domain` is an **error** in `.dependency-cruiser.cjs`). A new column is NOT published until someone adds it there *and* to the module's OpenAPI registry.
- **Success responses go through `respondOk()`** (`packages/shared/src/http/response.util.ts`). A hand-written envelope must still carry `error`; `apps/api/tests/response-envelope.test.ts` enforces it.
- **Two guard tests protect this contract** — run them, extend them, never delete an assertion to make a build pass.

### Module Isolation & Database Boundaries (STRICT INVARIANT)
- **A repository MUST ONLY query tables owned by its own module.** Under NO circumstances may a repository in `packages/modules/<module-A>/src/infrastructure/repositories/*` import or execute SQL queries (`SELECT`, `INSERT`, `UPDATE`, `DELETE`, `JOIN`) against database tables owned by `<module-B>`.
- **SINGLE SANCTIONED EXCEPTION — `@salon/marketplace` (DECISION-006).** Marketplace is a read-oriented (Pattern C) discovery surface and may perform **read-only, tenant-scoped** queries over foreign tables (`businesses`, `branches`, `services`, `staff_members`, `reviews`). It must never write to them. See `docs/90-shared/10-decisions-history/iadr/DECISION-006-Marketplace-Read-Only-Cross-Module-Access.md`.
- **Cross-module interactions MUST go through Domain Ports and Query Services.** Module A defines a port interface in `application/ports/`; Module B exports a query service fulfilling it; wiring is done via Dependency Injection in `apps/api/src/http/routes/index.ts`. (Precedent: `@salon/customer` and `@salon/staff`).

### Error Handling & Security Invariants
- **Client-facing errors** MUST extend `AppError` from `@salon/shared` (forbidden, unauthorized, etc.).
- **Invariant failures** MUST throw plain `Error`, **not UnauthorizedError**. Never leak internal details to the end-user.
- **Auth & Tokens:** Short-lived access tokens (15 min, stateless), refresh tokens opaque at rest. Refresh token rotation has to be atomic with labelled CAS outcomes.
- **Backend Engineering Contract:** For fail-closed security defaults, route cleanliness (no anonymous closures), mutating vs aggregate query scoping, `:businessId` parameter canonicalization, and pragmatic SOLID, strictly follow [`.agents/rules/backend-engineering-contract.md`](.agents/rules/backend-engineering-contract.md).

### Database Migrations (STRICT — Violations Break Every Environment)
- **`db:push` is forbidden on shared databases.** It writes live schema directly and records **nothing** in `drizzle.__drizzle_migrations`. The only supported flow is `pnpm db:generate <name>` → `pnpm db:migrate`. (`db:push` refuses to run unless `ALLOW_DB_PUSH=1` is set explicitly.)
- **Every migration ships as three things:** `NNNN_name.sql` **+** `NNNN_name_snapshot.json` **+** a `_journal.json` entry (`packages/infrastructure/database/tests/migration-integrity.test.ts` enforces this).
- **The journal is the source of truth for what has run.** Never re-order or hand-edit entries after a migration has been applied anywhere; never delete a committed migration file.
- **Never trust a table count as proof of parity.** Only structural comparison is proof: `pnpm --filter @salon/database db:verify`.

---

## 6. Frontend & UI Engineering Standards

All frontend code in `apps/web` and `packages/ui` must comply with dedicated domain rules. Run the verification guards before finishing:
```bash
pnpm design:guard    # Enforces design constitution, token radii, token colors, zero raw hex
pnpm frontend:guard  # Ratchet guard for architecture, dependencies, and state boundaries
```

Consult the normative contracts for specific frontend workflows:
- **Design System & Tokens:** Follow [`.agents/rules/design-language.md`](.agents/rules/design-language.md) — The constitution (`design-constitution.json`) wins over inspiration. Pill buttons (`rounded-btn`), `rounded-input`, `rounded-card`, token colors only, no raw hex.
- **Frontend Architecture & Guards:** Follow [`.agents/rules/frontend-engineering.md`](.agents/rules/frontend-engineering.md) — Subtractive-first, pure derivation (`useMemo`), no green-washing tests, never fake functionality, reuse shared primitives.
- **Production & Interaction Contract:** Follow [`.agents/rules/frontend-production-contract.md`](.agents/rules/frontend-production-contract.md) — Production means a completed task (save and reload), one owner per state kind, API boundary unwrap discipline, honest form lifecycles.
- **Form Validation & Normalization:** Follow [`.agents/rules/form-validation-contract.md`](.agents/rules/form-validation-contract.md) — Contract-first `zodResolver`, E.164 phone normalization, native `<input type="date">`, typed server-to-form error mapping with `aria-invalid`.
- **Responsive Layout & Drawers:** Follow [`.agents/rules/workspace-responsive-patterns.md`](.agents/rules/workspace-responsive-patterns.md) — Standard mobile header (`< md`) vs desktop header (`≥ md`), horizontal pill rails (`< lg`), stacked cards vs data tables.
- **Authorization & Capability UI:** Follow [`.agents/rules/authorization-ui.md`](.agents/rules/authorization-ui.md) — Never check raw role names; use `useCapability(policy)`, centralized Owner bypass, hide-don't-lock policy, graceful `<PermissionGate>` redirects.

---

## 7. Git Workflow & Safety Rules

Before performing any Git operations, consult [`.agents/rules/git-workflow.md`](.agents/rules/git-workflow.md):
- **STRICT REQUIREMENT — Explicit Permission Gate:** Never execute mutating Git commands (`git commit`, `git push`, `git rebase`, `git reset`, `git merge`, `git checkout` discarding changes, `git clean`) without explicit user permission and review first. Present the proposed command, diff summary, and plan for user confirmation.
- **Autonomous Read-Only Commands:** Inspection commands (`git status`, `git diff`, `git log`, `git branch -a`) may run autonomously. Never combine informational and mutating commands in a single execution.
- **Commit Formatting:** Terse, human-grade commit messages following the `caveman-commit` skill (`<type>(<scope>): <imperative summary>`). Group changes into self-contained atomic commits.

---

## 8. Fresha — External Sources of Truth

Use the `source-of-truth` skill when the task depends on external product/API behaviour.

Don't invent undocumented:
- endpoints
- fields
- states
- perms
- rate limits
- retries
- webhook behavior
- pagination behavior
- lifecycle rules

---

## 9. Module Roadmap & Working Backlog

### ✅ DONE
- **Infra:** config, database (all schemas), shared errors, logger, validation
- **Auth & Identity:** register, login, logout, refresh, **refresh-token rotation with labelled CAS outcomes** (hybrid Bearer + HttpOnly refresh cookie)
- **Business & Branch:** tenant setup, business member onboarding, branch management
- **RBAC:** permission matrix, custom roles, owner bypass, `requirePermission` middleware
- **Service & Staff:** service catalog, staff schedules, allocations, portfolio
- **Customer:** CRM, profiles, notes, tags, B2C favourites
- **Appointment:** booking engine, calendar allocations, FSM status transitions

### ⚠️ Partially Done
- **Payment:** cash capture (full/partial), cash refunds, list/detail, full payment auto-completes the appointment. **NOT implemented: Stripe checkout, deposits, gateway webhooks, card/online methods.**
- **Review / Notification / Marketplace / Media:** database tables are migrated, but the packages are stubs (`src/index.ts` is `export {}`). No module code exists.
- **`@salon/events`:** empty package (`src/index.ts` is 0 bytes). **There is no event bus.**

### 🎯 Working Backlog — The Source of Truth for What's Next
See **[docs/20-backend/30-implementation/BACKLOG.md](docs/20-backend/30-implementation/BACKLOG.md)** for the prioritised backend work list.

⚠️ **The module order below is NOT a dependency graph.** Marketplace is a *capstone* (it needs a public ingress layer, a discovery projection, a geo/search index and a review producer first). Notification needs Redis + BullMQ — neither exists in code yet.

1. **P0 small issues & doc truth** — see BACKLOG.md
2. **P1 architecture decisions** — ~~Marketplace ownership conflict (BE-010)~~ **✅ resolved 2026-09-25 (DECISION-006: read-only, tenant-scoped, Marketplace-only exception)**; geo / search / public-ingress decisions remain open
3. **Review module** — cheapest leaf; tables already migrated; depends only on completed appointments
4. **Media module** — no listing can render without salon imagery
5. **Redis + BullMQ → Notification module** — reminders are the core product value
6. **Marketplace** — decomposed into M1–M7 in BACKLOG.md; events/outbox come **last**, not first
