'use client';

import { useQueryClient } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  bumpSessionEpoch,
  getPortalAccessToken,
  getSessionEpoch,
  onTerminalAuthFailure,
  refreshAccessTokenWithOutcome,
  setActiveBranchId,
  setActiveBusinessId,
  setPortalAccessToken,
} from '@/lib/api-client';
import {
  type AcceptInvitationPayload,
  AuthApiError,
  type AuthUser,
  acceptInvitationRequest,
  loginRequest,
  logoutRequest,
  meRequest,
  type RegisterPayload,
  registerRequest,
} from './api';
import { teardownSessionCache } from './session-teardown';

export type SessionStatus = 'loading' | 'authenticated' | 'unauthenticated';
export type PortalMode = 'partner' | 'client';

export interface PortalSessionState {
  status: SessionStatus;
  user: AuthUser | null;
  token: string | null;
}

interface SessionContextValue {
  // Context-aware session for the current route
  status: SessionStatus;
  user: AuthUser | null;
  portal: PortalMode;
  setPortal: (portal: PortalMode) => void;

  // Portal session views backed by the browser's single refresh credential
  clientSession: PortalSessionState;
  partnerSession: PortalSessionState;

  // Authentication actions (portal-scoped)
  login: (email: string, password: string, portalMode?: PortalMode) => Promise<AuthUser>;
  register: (payload: RegisterPayload, portalMode?: PortalMode) => Promise<AuthUser>;
  acceptInvitation: (
    payload: AcceptInvitationPayload,
  ) => Promise<{ user: AuthUser; businessId: string }>;
  logout: (portalMode?: PortalMode) => Promise<void>;
  updateUser: (updatedUser: AuthUser) => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

// Non-secret profile caches only. Access tokens are NEVER persisted (they live
// in the API client's in-memory store) — the HttpOnly refresh cookie is the
// sole durable credential, so an XSS read of localStorage yields no bearer token.
export const STORAGE_KEYS = {
  clientUser: 'salon_client_auth_user',
  partnerUser: 'salon_partner_auth_user',
  preferredPortal: 'salon_portal_mode',
} as const;

function readCachedUser(userKey: string): AuthUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const rawUser = localStorage.getItem(userKey);
    if (!rawUser) return null;
    return JSON.parse(rawUser) as AuthUser;
  } catch {
    return null;
  }
}

/** Reads a cached profile to decide WHETHER a portal has an authenticated user.
 * The status is `authenticated` only after a live refresh confirms it (F-01/F-07);
 * the cache alone yields `loading`, never `authenticated`, so server and client
 * first-paint agree and the refresh effect resolves the real status. */
function readCachedProfile(userKey: string): PortalSessionState {
  if (typeof window === 'undefined') {
    return { status: 'loading', user: null, token: null };
  }
  const user = readCachedUser(userKey);
  if (user) {
    return { status: 'loading', user, token: null };
  }
  return { status: 'unauthenticated', user: null, token: null };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const routePortal: PortalMode = pathname?.startsWith('/partner') ? 'partner' : 'client';
  const queryClient = useQueryClient();

  const [_preferredPortal, setPreferredPortalState] = useState<PortalMode>('client');

  const [clientSession, setClientSession] = useState<PortalSessionState>(() => ({
    status: 'loading',
    user: null,
    token: null,
  }));
  const [partnerSession, setPartnerSession] = useState<PortalSessionState>(() => ({
    status: 'loading',
    user: null,
    token: null,
  }));

  useEffect(() => {
    setClientSession((prev) =>
      prev.status === 'loading' ? readCachedProfile(STORAGE_KEYS.clientUser) : prev,
    );
    setPartnerSession((prev) =>
      prev.status === 'loading' ? readCachedProfile(STORAGE_KEYS.partnerUser) : prev,
    );
    const savedPortal = localStorage.getItem(STORAGE_KEYS.preferredPortal);
    if (savedPortal === 'client' || savedPortal === 'partner') {
      setPreferredPortalState(savedPortal);
    }
  }, []);

  const setPortal = useCallback((newPortal: PortalMode) => {
    setPreferredPortalState(newPortal);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.preferredPortal, newPortal);
    }
  }, []);

  const clearAllPortalSessions = useCallback(() => {
    setPortalAccessToken('partner', null);
    setPortalAccessToken('client', null);
    setPartnerSession({ status: 'unauthenticated', user: null, token: null });
    setClientSession({ status: 'unauthenticated', user: null, token: null });
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEYS.partnerUser);
      localStorage.removeItem(STORAGE_KEYS.clientUser);
    }
    setActiveBusinessId(null);
    setActiveBranchId(null);
  }, []);

  // Reconciles the secondary portal slot with the single shared refresh cookie (`FE-02`).
  // If the secondary portal holds the SAME user, sync its token/profile without a second
  // refresh rotation; if it holds a DIFFERENT user, clear it so two portals never claim
  // conflicting identities on one cookie.
  const reconcileSecondaryPortal = useCallback(
    (primaryPortal: PortalMode, user: AuthUser, accessToken: string) => {
      const otherPortal: PortalMode = primaryPortal === 'partner' ? 'client' : 'partner';
      const otherKey =
        otherPortal === 'partner' ? STORAGE_KEYS.partnerUser : STORAGE_KEYS.clientUser;
      const setOtherSession = otherPortal === 'partner' ? setPartnerSession : setClientSession;
      const otherCached = readCachedUser(otherKey);

      if (otherCached && otherCached.id === user.id) {
        setPortalAccessToken(otherPortal, accessToken);
        setOtherSession({ status: 'authenticated', user, token: accessToken });
        localStorage.setItem(otherKey, JSON.stringify(user));
      } else {
        setPortalAccessToken(otherPortal, null);
        localStorage.removeItem(otherKey);
        setOtherSession({ status: 'unauthenticated', user: null, token: null });
        if (otherPortal === 'partner') {
          setActiveBusinessId(null);
          setActiveBranchId(null);
        }
      }
    },
    [],
  );

  // Subscribe to terminal 401/403 refresh rejections from background API calls (`FE-04`).
  useEffect(() => {
    return onTerminalAuthFailure((_portal, failureEpoch) => {
      if (getSessionEpoch() !== failureEpoch) return;
      clearAllPortalSessions();
      void teardownSessionCache(queryClient, { clearPartnerTenant: true });
    });
  }, [clearAllPortalSessions, queryClient]);

  const restorePortal = useCallback(
    async (portal: PortalMode) => {
      const startEpoch = getSessionEpoch();
      const hadSession = Boolean(
        getPortalAccessToken('client') ||
          getPortalAccessToken('partner') ||
          readCachedUser(STORAGE_KEYS.clientUser) ||
          readCachedUser(STORAGE_KEYS.partnerUser),
      );
      const outcome = await refreshAccessTokenWithOutcome(portal, { notifyOnUnauthorized: false });
      if (getSessionEpoch() !== startEpoch) return;

      const setSession = portal === 'partner' ? setPartnerSession : setClientSession;
      const userKey = portal === 'partner' ? STORAGE_KEYS.partnerUser : STORAGE_KEYS.clientUser;

      if (outcome.status === 'unauthorized') {
        clearAllPortalSessions();
        // A first-time guest has no private session to evict. Clearing the cache
        // here cancels public pages' initial requests as they mount.
        if (hadSession) await teardownSessionCache(queryClient, { clearPartnerTenant: true });
        return;
      }

      if (outcome.status === 'transient_error') {
        // Preserve recoverable session state on transient 5xx/network failure (`FE-04`).
        const cachedUser = readCachedUser(userKey);
        const existingToken = getPortalAccessToken(portal);
        if (cachedUser) {
          setSession({ status: 'authenticated', user: cachedUser, token: existingToken });
        } else {
          setSession({ status: 'unauthenticated', user: null, token: null });
        }
        return;
      }

      const token = outcome.accessToken;
      try {
        const { user } = await meRequest(portal);
        if (getSessionEpoch() !== startEpoch) return;
        setPortalAccessToken(portal, token);
        setSession({ status: 'authenticated', user, token });
        localStorage.setItem(userKey, JSON.stringify(user));
        reconcileSecondaryPortal(portal, user, token);
      } catch (err) {
        if (getSessionEpoch() !== startEpoch) return;
        if (err instanceof AuthApiError && (err.status === 401 || err.status === 403)) {
          clearAllPortalSessions();
          await teardownSessionCache(queryClient, { clearPartnerTenant: true });
          return;
        }
        const cachedUser = readCachedUser(userKey);
        if (cachedUser) {
          setPortalAccessToken(portal, token);
          setSession({ status: 'authenticated', user: cachedUser, token });
          reconcileSecondaryPortal(portal, cachedUser, token);
        } else {
          setSession({ status: 'unauthenticated', user: null, token: null });
        }
      }
    },
    [clearAllPortalSessions, queryClient, reconcileSecondaryPortal],
  );

  // Resolve the session for the current route portal in a single refresh pass (`FE-02`).
  useEffect(() => {
    void restorePortal(routePortal);
  }, [routePortal, restorePortal]);

  const commitPortalAuth = useCallback(
    (targetPortal: PortalMode, user: AuthUser, accessToken: string) => {
      setPortalAccessToken(targetPortal, accessToken);
      if (targetPortal === 'partner') {
        setPartnerSession({ status: 'authenticated', user, token: accessToken });
        localStorage.setItem(STORAGE_KEYS.partnerUser, JSON.stringify(user));
      } else {
        setClientSession({ status: 'authenticated', user, token: accessToken });
        localStorage.setItem(STORAGE_KEYS.clientUser, JSON.stringify(user));
      }
      reconcileSecondaryPortal(targetPortal, user, accessToken);
      setPortal(targetPortal);
    },
    [reconcileSecondaryPortal, setPortal],
  );

  const login = useCallback(
    async (email: string, password: string, portalMode?: PortalMode): Promise<AuthUser> => {
      const targetPortal = portalMode || routePortal;
      const epoch = bumpSessionEpoch();
      const result = await loginRequest(email, password, targetPortal);
      if (getSessionEpoch() !== epoch) return result.user;

      await teardownSessionCache(queryClient, {
        clearPartnerTenant: true,
        userId: result.user.id,
      });
      if (getSessionEpoch() !== epoch) return result.user;

      commitPortalAuth(targetPortal, result.user, result.accessToken);
      return result.user;
    },
    [routePortal, queryClient, commitPortalAuth],
  );

  const register = useCallback(
    async (payload: RegisterPayload, portalMode?: PortalMode): Promise<AuthUser> => {
      const targetPortal = portalMode || routePortal;
      const epoch = bumpSessionEpoch();
      const result = await registerRequest(payload, targetPortal);
      if (getSessionEpoch() !== epoch) return result.user;

      await teardownSessionCache(queryClient, {
        clearPartnerTenant: true,
        userId: result.user.id,
      });
      if (getSessionEpoch() !== epoch) return result.user;

      commitPortalAuth(targetPortal, result.user, result.accessToken);
      return result.user;
    },
    [routePortal, queryClient, commitPortalAuth],
  );

  const acceptInvitation = useCallback(
    async (payload: AcceptInvitationPayload): Promise<{ user: AuthUser; businessId: string }> => {
      const epoch = bumpSessionEpoch();
      const result = await acceptInvitationRequest(payload);
      if (getSessionEpoch() !== epoch) {
        return { user: result.user, businessId: result.businessId };
      }

      await teardownSessionCache(queryClient, {
        nextBusinessId: result.businessId,
        userId: result.user.id,
      });
      if (getSessionEpoch() !== epoch) {
        return { user: result.user, businessId: result.businessId };
      }

      commitPortalAuth('partner', result.user, result.accessToken);
      return { user: result.user, businessId: result.businessId };
    },
    [queryClient, commitPortalAuth],
  );

  const logout = useCallback(
    async (portalMode?: PortalMode): Promise<void> => {
      const targetPortal = portalMode || routePortal;
      bumpSessionEpoch();
      clearAllPortalSessions();
      await teardownSessionCache(queryClient, {
        clearPartnerTenant: true,
      });
      await logoutRequest(targetPortal);
    },
    [routePortal, queryClient, clearAllPortalSessions],
  );

  const updateUser = useCallback(
    (updatedUser: AuthUser) => {
      if (routePortal === 'partner') {
        setPartnerSession((prev) => ({ ...prev, user: updatedUser }));
        localStorage.setItem(STORAGE_KEYS.partnerUser, JSON.stringify(updatedUser));
      } else {
        setClientSession((prev) => ({ ...prev, user: updatedUser }));
        localStorage.setItem(STORAGE_KEYS.clientUser, JSON.stringify(updatedUser));
      }
    },
    [routePortal],
  );

  const activeSession = routePortal === 'partner' ? partnerSession : clientSession;
  const value = useMemo(
    () => ({
      status: activeSession.status,
      user: activeSession.user,
      portal: routePortal,
      setPortal,
      clientSession,
      partnerSession,
      login,
      register,
      acceptInvitation,
      logout,
      updateUser,
    }),
    [
      activeSession,
      routePortal,
      setPortal,
      clientSession,
      partnerSession,
      login,
      register,
      acceptInvitation,
      logout,
      updateUser,
    ],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession must be used inside <SessionProvider>');
  return context;
}
