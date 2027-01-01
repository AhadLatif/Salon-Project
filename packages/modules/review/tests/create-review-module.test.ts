import type { Database } from '@salon/database';
import type { RequestHandler } from 'express';
import { describe, expect, it } from 'vitest';
import { createReviewModule } from '../src/index.js';

const noop: RequestHandler = (_req, _res, next) => next();

function validDeps() {
  return {
    database: {} as Database,
    authMiddleware: noop,
    tenantMiddleware: noop,
    requirePermission: () => noop,
    requireBranchContext: () => noop,
    optionalAuth: noop,
    discoveryRateLimiter: noop,
    publicBranches: { isBranchPubliclyBookable: async () => true },
    staffNames: { getActiveMemberDisplayName: async () => null },
    reviewAccess: {
      hasPermission: async () => false,
      isOwner: async () => false,
    },
    appointmentQueryPort: { getAppointmentForReview: async () => null },
    customerQueryPort: {
      getCustomerById: async () => null,
      getPublicDisplayNamesByIds: async () => new Map(),
    },
    businessMembershipChecker: { isUserActiveMemberOfBusiness: async () => false },
  };
}

describe('createReviewModule fail-closed startup guards', () => {
  it.each([
    'authMiddleware',
    'tenantMiddleware',
    'requirePermission',
    'requireBranchContext',
    'optionalAuth',
    'discoveryRateLimiter',
    'reviewAccess',
  ] as const)('throws Security misconfiguration when %s is missing', (key) => {
    const deps = { ...validDeps(), [key]: undefined } as unknown as Parameters<
      typeof createReviewModule
    >[0];
    expect(() => createReviewModule(deps)).toThrow(/Security misconfiguration/);
  });
});
