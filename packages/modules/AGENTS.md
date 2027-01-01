# packages/modules

Read the [backend contract](../../.agents/rules/backend-engineering-contract.md) before changing a module.

- Repositories query only their own module's tables; cross-module reads go through application ports wired in `apps/api/src/http/routes/index.ts` (Marketplace read exception: contract §6).
- Entity, policy and presenter rules: contract §9. Run the API entity and envelope guards after changing them.

