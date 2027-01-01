# apps/api

Read the [backend contract](../../.agents/rules/backend-engineering-contract.md) before changing API code.

- Trace behavior from the [route composition root](src/http/routes/index.ts) through the module's route, controller, use case and repository.
- Only controllers read `req.body` and request headers.
- After changing entities, presenters or response envelopes: `pnpm --filter @salon/api exec vitest run tests/entity-shape.test.ts tests/response-envelope.test.ts`.

