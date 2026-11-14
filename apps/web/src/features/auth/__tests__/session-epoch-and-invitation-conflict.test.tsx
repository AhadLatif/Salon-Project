import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bumpSessionEpoch,
  createPortalClient,
  getPortalAccessToken,
  getSessionEpoch,
  onTerminalAuthFailure,
  refreshAccessTokenWithOutcome,
  resetSessionEpochForTests,
  setPortalAccessToken,
} from '@/lib/api-client';
import { STORAGE_KEYS } from '../session';

const storageMap = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => storageMap.get(key) ?? null,
  setItem: (key: string, val: string) => {
    storageMap.set(key, val);
  },
  removeItem: (key: string) => {
    storageMap.delete(key);
  },
  clear: () => {
    storageMap.clear();
  },
};

Object.defineProperty(globalThis, 'localStorage', {
  value: localStorageMock,
  writable: true,
  configurable: true,
});
Object.defineProperty(globalThis, 'window', {
  value: globalThis,
  writable: true,
  configurable: true,
});

const mockUseSession = vi.fn();
vi.mock('@/features/auth/session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/auth/session')>();
  return {
    ...actual,
    useSession: () => mockUseSession(),
  };
});

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/partner/invitations/accept',
}));

describe('Session Epoch, Refresh Resilience & Invitation Session Conflict (Artifact 04)', () => {
  beforeEach(() => {
    localStorage.clear();
    resetSessionEpochForTests();
    vi.restoreAllMocks();
  });

  it('discards late refresh token resolution when sessionEpoch advances during in-flight refresh (FE-03)', async () => {
    let resolveRefreshFetch!: (res: Response) => void;
    const refreshFetchPromise = new Promise<Response>((resolve) => {
      resolveRefreshFetch = resolve;
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(() => refreshFetchPromise);

    // Start refresh under Epoch 0
    expect(getSessionEpoch()).toBe(0);
    const pendingRefresh = refreshAccessTokenWithOutcome('partner');

    // User logs out or switches identity while refresh is still in flight -> Epoch 1
    const nextEpoch = bumpSessionEpoch();
    expect(nextEpoch).toBe(1);
    setPortalAccessToken('partner', null);

    // Late Epoch 0 refresh finally resolves with User A's token
    resolveRefreshFetch(
      new Response(
        JSON.stringify({
          success: true,
          data: { tokens: { accessToken: 'stale-epoch-0-token' } },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const outcome = await pendingRefresh;
    expect(outcome.epoch).toBe(0);
    // Token store must NOT be polluted by the stale Epoch 0 resolution
    expect(getPortalAccessToken('partner')).toBeNull();
  });

  it('distinguishes terminal 401 refresh failure from transient 503 network failure (FE-04)', async () => {
    const terminalEvents: Array<{ portal: string; epoch: number }> = [];
    const unsubscribe = onTerminalAuthFailure((portal, epoch) => {
      terminalEvents.push({ portal, epoch });
    });

    try {
      // 1. Seed an in-memory token and mock a transient 503 on refresh
      setPortalAccessToken('partner', 'existing-valid-token');
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify({ success: false }), { status: 503 }),
      );

      const transientOutcome = await refreshAccessTokenWithOutcome('partner');
      expect(transientOutcome.status).toBe('transient_error');
      // Transient 503 must NOT wipe the token or fire terminal auth listeners
      expect(getPortalAccessToken('partner')).toBe('existing-valid-token');
      expect(terminalEvents).toHaveLength(0);

      // 2. Mock a terminal 401 on refresh
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify({ success: false }), { status: 401 }),
      );

      const unauthorizedOutcome = await refreshAccessTokenWithOutcome('partner');
      expect(unauthorizedOutcome.status).toBe('unauthorized');
      // Terminal 401 MUST clear tokens and notify SessionProvider listeners
      expect(getPortalAccessToken('partner')).toBeNull();
      expect(terminalEvents).toEqual([{ portal: 'partner', epoch: getSessionEpoch() }]);
    } finally {
      unsubscribe();
    }
  });

  it('never replays a 401 request if sessionEpoch advanced before refresh completed (FE-02, FE-03)', async () => {
    setPortalAccessToken('partner', 'expired-user-a-token');

    let callCount = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      callCount += 1;
      const url = typeof input === 'string' ? input : input instanceof Request ? input.url : '';

      if (url.includes('/api/v1/auth/refresh')) {
        // Trigger identity change (e.g. User B login or logout) occurring during refresh
        bumpSessionEpoch();
        setPortalAccessToken('partner', 'user-b-fresh-token');
        return new Response(
          JSON.stringify({
            success: true,
            data: { tokens: { accessToken: 'user-a-refreshed-token' } },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      // Initial business request returns 401
      return new Response(JSON.stringify({ success: false, error: { message: 'Unauthorized' } }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const testPartnerApi = createPortalClient('partner');
    const res = await testPartnerApi.GET('/api/v1/businesses/me');
    expect(res.response.status).toBe(401);
    // 1 initial request + 1 refresh attempt, NO replay of User A's request under User B's session!
    expect(callCount).toBe(2);
    expect(getPortalAccessToken('partner')).toBe('user-b-fresh-token');
  });

  it('renders an active-session conflict warning gate when signed-in partner email differs from invitation email (Nov 5 #2)', async () => {
    const { InvitationAcceptView } = await import('../components/invitation-accept-view');

    mockUseSession.mockReturnValue({
      partnerSession: {
        status: 'authenticated',
        user: {
          id: 'owner-1',
          email: 'owner@salon.com',
          fullName: 'Olivia Owner',
        },
        token: 'owner-token',
      },
      clientSession: {
        status: 'unauthenticated',
        user: null,
        token: null,
      },
      acceptInvitation: vi.fn(),
      logout: vi.fn(),
    });

    const queryClient = new QueryClient();
    const html = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <InvitationAcceptView
          token="inv-token-123"
          initialInvitation={{
            email: 'staff@salon.com',
            firstName: 'Sam',
            lastName: 'Stylist',
            businessId: 'biz-123',
            businessName: 'Luxe Studio',
            roleName: 'stylist',
            requiresPasswordSetup: true,
            expiresAt: '2026-12-01T00:00:00.000Z',
          }}
        />
      </QueryClientProvider>,
    );

    expect(html).toContain('Active session conflict');
    expect(html).toContain('owner@salon.com');
    expect(html).toContain('staff@salon.com');
    expect(html).toContain('Sign out &amp; continue as staff@salon.com');
    // Acceptance password form is gated until the conflict is acknowledged
    expect(html).not.toContain('Accept &amp; Create Account');
    expect(STORAGE_KEYS.partnerUser).toBe('salon_partner_auth_user');
  });
});
