import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  partnerApi,
  resetSessionEpochForTests,
  setPortalAccessToken,
} from '@/lib/api-client';
import { businessKeys, fetchMyBusinesses } from '../api';
import { resolvePostLoginDestination, shouldRedirectFromOnboarding } from '../workspace-state';

const mockUseActiveBusiness = vi.fn();
const mockUseSession = vi.fn();

vi.mock('@/features/business/context', () => ({
  useActiveBusiness: () => mockUseActiveBusiness(),
}));

vi.mock('@/features/auth/session', () => ({
  useSession: () => mockUseSession(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}));

describe('Business Membership Error Propagation & Workspace Recovery (Artifact 04 / FE-01 & FE-06)', () => {
  beforeEach(() => {
    resetSessionEpochForTests();
    vi.restoreAllMocks();
  });

  it('propagates HTTP 500/503 errors from fetchMyBusinesses instead of silently returning [] (FE-06)', async () => {
    setPortalAccessToken('partner', 'valid-partner-token');

    vi.spyOn(partnerApi, 'GET').mockResolvedValueOnce({
      data: undefined,
      error: {
        success: false,
        error: { message: 'Database connection pool exhausted' },
      },
      response: new Response(null, { status: 503 }),
    } as never);

    await expect(fetchMyBusinesses()).rejects.toThrow(ApiError);
  });

  it('namespaces businessKeys.mine by userId so switching accounts never shares membership cache keys (FE-01)', () => {
    const keyUserA = businessKeys.mine('user-a-uuid');
    const keyUserB = businessKeys.mine('user-b-uuid');

    expect(keyUserA).toEqual(['user', 'user-a-uuid', 'businesses', 'me']);
    expect(keyUserB).toEqual(['user', 'user-b-uuid', 'businesses', 'me']);
    expect(keyUserA).not.toEqual(keyUserB);
  });

  it('renders retryable error recovery state in WorkspaceContent when membership query fails instead of PartnerWorkspaceHub (FE-06)', async () => {
    const { WorkspaceContent } = await import('@/app/partner/(workspace)/layout');

    mockUseActiveBusiness.mockReturnValue({
      activeBusiness: null,
      businesses: [],
      activeBranch: null,
      branches: [],
      isLoading: false,
      isBranchesLoading: false,
      isError: true,
      error: new Error('Temporary gateway timeout while loading memberships'),
      setActiveBusiness: vi.fn(),
      setActiveBranch: vi.fn(),
      refetchBusinesses: vi.fn(),
      refetchBranches: vi.fn(),
    });

    mockUseSession.mockReturnValue({
      logout: vi.fn(),
    });

    const html = renderToStaticMarkup(
      <WorkspaceContent>
        <div>Protected Dashboard Content</div>
      </WorkspaceContent>,
    );

    expect(html).toContain('Unable to load your workspace');
    expect(html).toContain('Temporary gateway timeout while loading memberships');
    expect(html).toContain('Try again');
    expect(html).toContain('Sign out');
    // Must NOT show the "no businesses / create business" setup hub or protected children
    expect(html).not.toContain('Protected Dashboard Content');
    expect(html).not.toContain('Create a business');
  });

  it('prevents false onboarding redirects when membership check fails during login or onboarding guard (FE-06)', () => {
    expect(
      resolvePostLoginDestination({
        portal: 'partner',
        businessCount: 0,
        intent: null,
        membershipCheckFailed: true,
      }),
    ).toBe('/partner/dashboard');

    expect(
      shouldRedirectFromOnboarding({
        isLoading: false,
        isError: true,
        businessCount: 1,
        mode: null,
      }),
    ).toBe(false);
  });
});
