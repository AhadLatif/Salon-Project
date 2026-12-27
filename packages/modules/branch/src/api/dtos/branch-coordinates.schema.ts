import type { z } from '@salon/validation';

export function validateBranchCoordinatePair(
  {
    latitude,
    longitude,
  }: { latitude?: string | null | undefined; longitude?: string | null | undefined },
  ctx: z.RefinementCtx,
): void {
  // A pair may be omitted, assigned, or explicitly cleared together.
  if (latitude === longitude || (typeof latitude === 'string' && typeof longitude === 'string'))
    return;

  ctx.addIssue({
    code: 'custom',
    path: [typeof latitude === 'string' || latitude === null ? 'longitude' : 'latitude'],
    message: 'Provide both latitude and longitude, or clear both together.',
  });
}
