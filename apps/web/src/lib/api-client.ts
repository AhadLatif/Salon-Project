import { createApiClient } from '@salon/api-client';

export type Portal = 'partner' | 'client';

// ---------------------------------------------------------------------------
// Access tokens — in memory ONLY (F-01)
// ---------------------------------------------------------------------------
// The access token is a short-lived (15 min) bearer that is deliberately NEVER
// persisted: localStorage/sessionStorage would hand any XSS a replayable
// credential and defeat the HttpOnly refresh cookie. See
// docs/30-frontend/10-design/05-security-and-auth.md (Option C — hybrid).
// On hard reload the token is gone; SessionProvider bootstraps a fresh one
// from the refresh cookie via refreshAccessToken().
const tokens: Record<Portal, string | null> = { partner: null, client: null };

export function setPortalAccessToken(portal: Portal, token: string | null) {
  tokens[portal] = token;
}

export function getPortalAccessToken(portal: Portal): string | null {
  return tokens[portal];
}

let activeBusinessId: string | null = null;
let activeBranchId: string | null = null;
let sessionEpoch = 0;

export type RefreshOutcome =
  | { status: 'refreshed'; accessToken: string; epoch: number }
  | { status: 'unauthorized'; epoch: number }
  | { status: 'transient_error'; error: unknown; epoch: number };

let refreshPromise: Promise<RefreshOutcome> | null = null;

type TerminalAuthFailureListener = (portal: Portal, epoch: number) => void;
const terminalAuthListeners = new Set<TerminalAuthFailureListener>();

/**
 * Returns the current monotonic session generation counter (`FE-03`).
 */
export function getSessionEpoch(): number {
  return sessionEpoch;
}

/**
 * Advances the monotonic session generation counter and drops any in-flight
 * refresh promise so late resolutions from a prior identity cannot overwrite
 * a newer login, invitation acceptance, or logout (`FE-02`, `FE-03`).
 */
export function bumpSessionEpoch(): number {
  sessionEpoch += 1;
  refreshPromise = null;
  return sessionEpoch;
}

/**
 * Subscribes to terminal authentication failures (HTTP 401/403 during token
 * refresh or post-refresh replay) so `SessionProvider` can coherently tear
 * down authenticated UI state and private query caches (`FE-04`).
 */
export function onTerminalAuthFailure(listener: TerminalAuthFailureListener): () => void {
  terminalAuthListeners.add(listener);
  return () => {
    terminalAuthListeners.delete(listener);
  };
}

function notifyTerminalAuthFailure(portal: Portal, epoch: number): void {
  if (epoch !== sessionEpoch) return;
  for (const listener of terminalAuthListeners) {
    listener(portal, epoch);
  }
}

export function resetSessionEpochForTests(): void {
  sessionEpoch = 0;
  refreshPromise = null;
  tokens.partner = null;
  tokens.client = null;
  activeBusinessId = null;
  activeBranchId = null;
}

export function setActiveBusinessId(id: string | null) {
  activeBusinessId = id;
}

export function getActiveBusinessId() {
  return activeBusinessId;
}

export function setActiveBranchId(id: string | null) {
  activeBranchId = id;
}

export function getActiveBranchId() {
  return activeBranchId;
}

/**
 * Raw single-flight refresh — the ONE place that rotates the HttpOnly cookie.
 *
 * Shared across portals: the backend holds a single refresh cookie per browser,
 * so two concurrent rotations would fail its atomic CAS and log the user out.
 * Distinguishes terminal 401/403 rejection from transient 5xx/network errors (`FE-04`).
 */
function singleFlightRefreshWithOutcome(): Promise<RefreshOutcome> {
  if (!refreshPromise) {
    const startEpoch = sessionEpoch;
    let currentPromise: Promise<RefreshOutcome> | null = null;
    currentPromise = (async (): Promise<RefreshOutcome> => {
      try {
        const res = await fetch('/api/v1/auth/refresh', {
          method: 'POST',
          credentials: 'include',
        });
        if (res.status === 401 || res.status === 403) {
          return { status: 'unauthorized', epoch: startEpoch };
        }
        if (!res.ok) {
          return {
            status: 'transient_error',
            error: new Error(`Refresh failed with HTTP ${res.status}`),
            epoch: startEpoch,
          };
        }
        const body = await res.json();
        const accessToken = (body?.data?.tokens?.accessToken as string | null) ?? null;
        if (!accessToken) {
          return {
            status: 'transient_error',
            error: new Error('Refresh response missing accessToken'),
            epoch: startEpoch,
          };
        }
        return { status: 'refreshed', accessToken, epoch: startEpoch };
      } catch (error) {
        return { status: 'transient_error', error, epoch: startEpoch };
      } finally {
        // Clear the promise when it settles so future refreshes are never blocked.
        if (refreshPromise === currentPromise) {
          refreshPromise = null;
        }
      }
    })();
    refreshPromise = currentPromise;
  }
  return refreshPromise;
}

/**
 * Refreshes the session and returns a discriminated `RefreshOutcome` (`FE-03`, `FE-04`).
 * Commits the token or triggers terminal auth teardown ONLY if `sessionEpoch` has not
 * advanced while the refresh was in flight.
 */
export async function refreshAccessTokenWithOutcome(
  portal: Portal,
  { notifyOnUnauthorized = true } = {},
): Promise<RefreshOutcome> {
  const callerEpoch = sessionEpoch;
  const outcome = await singleFlightRefreshWithOutcome();
  if (outcome.epoch !== callerEpoch || sessionEpoch !== callerEpoch) {
    return outcome;
  }

  if (outcome.status === 'refreshed') {
    setPortalAccessToken(portal, outcome.accessToken);
  } else if (outcome.status === 'unauthorized') {
    setPortalAccessToken('partner', null);
    setPortalAccessToken('client', null);
    if (notifyOnUnauthorized) notifyTerminalAuthFailure(portal, callerEpoch);
  }

  return outcome;
}

/**
 * Refresh the session and store the new access token for `portal`.
 *
 * Callers may await this concurrently — the rotation itself is single-flight,
 * but each portal keeps its own in-memory copy of the (single) session token.
 */
export async function refreshAccessToken(portal: Portal): Promise<string | null> {
  const callerEpoch = sessionEpoch;
  const outcome = await refreshAccessTokenWithOutcome(portal);
  if (
    outcome.status === 'refreshed' &&
    outcome.epoch === callerEpoch &&
    sessionEpoch === callerEpoch
  ) {
    return outcome.accessToken;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Portal clients (F-03)
// ---------------------------------------------------------------------------
// Two explicit clients instead of one global that sniffs window.location to
// pick a token: the token a request carries is now decided by WHICH client the
// feature module imports, not by where the user happens to be in the app.

const BUSINESS_PATH_RE =
  /\/api\/v1\/businesses\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/|$|\?)/i;

export function createPortalClient(portal: Portal) {
  const baseUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'http://localhost:3000';
  const client = createApiClient(baseUrl);

  // Body-preserving copies of every request, stashed before fetch consumes
  // the body stream, so a 401 can be replayed for POST/PATCH/DELETE too (F-02).
  const replayable = new WeakMap<Request, Request>();
  const requestEpochs = new WeakMap<Request, number>();

  client.use({
    onRequest({ request }) {
      const token = tokens[portal];
      if (token && !request.headers.has('Authorization')) {
        request.headers.set('Authorization', `Bearer ${token}`);
      }
      // Business scoping is a partner-workspace concern; B2C calls never send it.
      // If the URL targets `/api/v1/businesses/:businessId/...`, prefer the path UUID
      // so the header and path can never drift out of sync across renders.
      if (portal === 'partner' && !request.headers.has('x-business-id')) {
        const pathMatch = BUSINESS_PATH_RE.exec(request.url);
        const resolvedBusinessId = pathMatch?.[1] ?? activeBusinessId;
        if (resolvedBusinessId) {
          request.headers.set('x-business-id', resolvedBusinessId);
        }
      }
      if (portal === 'partner' && activeBranchId && !request.headers.has('x-branch-id')) {
        request.headers.set('x-branch-id', activeBranchId);
      }
      // Clone BEFORE the body is consumed (openapi-fetch serialises it first).
      // The clone tees the body stream, so it stays readable after the original
      // request is sent.
      replayable.set(request, request.clone());
      requestEpochs.set(request, sessionEpoch);
      return request;
    },
    async onResponse({ request, response }) {
      const url = request.url;
      // Auth-flow endpoints are excluded: refresh/login must never trigger a
      // refresh retry, and logout should just clear rather than renew a session.
      const isAuthFlow =
        url.includes('/auth/refresh') ||
        url.includes('/auth/login') ||
        url.includes('/auth/logout');

      if (response.status === 401 && !isAuthFlow) {
        const requestEpoch = requestEpochs.get(request) ?? sessionEpoch;
        // Never refresh or replay a request dispatched under a stale session generation (FE-02, FE-03)
        if (requestEpoch !== sessionEpoch) {
          return response;
        }

        const outcome = await refreshAccessTokenWithOutcome(portal);
        const original = replayable.get(request);
        if (
          outcome.status === 'refreshed' &&
          outcome.epoch === requestEpoch &&
          sessionEpoch === requestEpoch &&
          original
        ) {
          original.headers.set('Authorization', `Bearer ${outcome.accessToken}`);
          // Raw fetch: the replayed response bypasses middleware, so a second
          // 401 cannot loop. A 401 means the server rejected the request in
          // auth middleware BEFORE any side effect, so replaying a mutation
          // cannot duplicate it.
          const replayedResponse = await fetch(original);
          if (replayedResponse.status === 401 && sessionEpoch === requestEpoch) {
            setPortalAccessToken('partner', null);
            setPortalAccessToken('client', null);
            notifyTerminalAuthFailure(portal, requestEpoch);
          }
          return replayedResponse;
        }
      }
      return response;
    },
  });

  return client;
}

/** Partner workspace API — attaches the partner token and x-business-id. */
export const partnerApi = createPortalClient('partner');
/** B2C client portal API — attaches the client token only. */
export const clientApi = createPortalClient('client');

// ---------------------------------------------------------------------------
// Response unwrapping (F-05) — ONE implementation of the {success,data,error}
// envelope contract shared by every feature module.
// ---------------------------------------------------------------------------

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: Record<string, string>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Rule §3: backend validation details arrive as Record<string, string> OR as
 * a zod-style array of {path, message}; both are flattened to one dictionary
 * and never discarded. */
function normalizeDetails(details: unknown): Record<string, string> {
  const map: Record<string, string> = {};
  if (!details || typeof details !== 'object') return map;
  if (Array.isArray(details)) {
    for (const d of details as Array<{ path?: unknown; message?: unknown }>) {
      const path = Array.isArray(d?.path) ? d.path.join('.') : String(d?.path ?? 'field');
      if (d?.message) map[path] = String(d.message);
    }
    return map;
  }
  for (const [key, val] of Object.entries(details as Record<string, unknown>)) {
    if (typeof val === 'string') {
      map[key] = val;
    } else if (val && typeof val === 'object' && 'message' in val) {
      map[key] = String((val as { message: unknown }).message);
    }
  }
  return map;
}

/** Any feature error class with a compatible constructor can be thrown by
 * `unwrap`, so `err instanceof ServiceApiError` checks keep working. */
type ApiErrorClass = new (
  status: number,
  message: string,
  details?: Record<string, string>,
) => Error;

/**
 * Unwraps the backend `{success, data, error}` envelope.
 *
 * Throws the feature's error class (default `ApiError`) carrying the HTTP
 * status, a human-readable message with validation details appended, and the
 * flattened `details` dictionary for field-level `setError` mapping.
 */
export function unwrap<T>(
  res: { data?: unknown; error?: unknown; response: Response },
  ErrorClass: ApiErrorClass = ApiError,
  mapMessage?: (status: number, serverMessage: string | null) => string,
): T {
  if (!res.response.ok) {
    const errorBody = res.error as { error?: { message?: string; details?: unknown } } | undefined;
    const serverMessage = errorBody?.error?.message ?? null;
    const details = normalizeDetails(errorBody?.error?.details);
    let message =
      mapMessage?.(res.response.status, serverMessage) ??
      serverMessage ??
      'Request failed. Please try again.';
    if (Object.keys(details).length > 0) {
      const summary = Object.entries(details)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ');
      message = `${message} (${summary})`;
    }
    throw new ErrorClass(
      res.response.status,
      message,
      Object.keys(details).length > 0 ? details : undefined,
    );
  }

  if (res.response.status === 204) {
    return undefined as unknown as T;
  }

  const envelope = res.data as
    | { success?: boolean; data?: T; error?: { message?: string } }
    | undefined;
  if (!envelope || envelope.success === false) {
    const message = envelope?.error?.message ?? 'Request failed. Please try again.';
    throw new ErrorClass(res.response.status, message);
  }
  return envelope.data as T;
}
