<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# apps/web and packages/ui

Open the matching rule in `.agents/rules/` before changing UI code:

- [frontend-engineering](../../.agents/rules/frontend-engineering.md) — auth/API layer, query keys, money formatting, state boundaries.
- [frontend-production-contract](../../.agents/rules/frontend-production-contract.md) — task completion, form lifecycles, sheets and dialogs, cache boundaries.
- [design-language](../../.agents/rules/design-language.md) — tokens, radii, colors, motion. Authority: [design constitution](../../packages/frontend-config/design-constitution.json).
- [form-validation-contract](../../.agents/rules/form-validation-contract.md) — schemas, input normalization, server error mapping.
- [workspace-responsive-patterns](../../.agents/rules/workspace-responsive-patterns.md) — breakpoints, headers, tables vs cards, drawers.
- [authorization-ui](../../.agents/rules/authorization-ui.md) — capabilities and permission gating.

Start from the relevant App Router page or feature and reuse [shared UI](../../packages/ui) before creating components.
For a complete product flow use the `frontend-production-quality` skill.

Before finishing: `pnpm design:guard` and `pnpm frontend:guard` (both also run in the pre-commit hook).
