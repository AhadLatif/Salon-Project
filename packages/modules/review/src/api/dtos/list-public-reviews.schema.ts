import { z } from '@salon/validation';

export const reviewBranchParams = z.object({ businessId: z.uuid(), branchId: z.uuid() });

function pageInteger(min: number, max: number) {
  return z.preprocess(
    (value) => (typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value),
    z.number().int().min(min).max(max),
  );
}

export const reviewPageQuery = z.strictObject({
  limit: pageInteger(1, 50).default(20),
  offset: pageInteger(0, 10000).default(0),
});
