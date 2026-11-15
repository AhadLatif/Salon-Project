import { UnauthorizedError } from '@salon/shared';
import type { Request } from 'express';
import type { ITokenVerifier, TokenPayload } from '../../application/ports/token-service.port.js';

/**
 * Extracts the `Authorization: Bearer <token>` header from the request and
 * verifies it via the token service.
 *
 * Per coding guidelines, all HTTP header access lives in the module's
 * `api/controllers` layer. Middlewares and use cases must NOT read headers directly.
 *
 * Returns the verified token payload, or throws `UnauthorizedError`.
 */
export function resolveAuthenticatedUser(req: Request, tokenService: ITokenVerifier): TokenPayload {
  const authHeader = req.headers.authorization;

  if (!authHeader?.toLowerCase().startsWith('bearer ')) {
    throw new UnauthorizedError('Missing or malformed Authorization header');
  }

  const token = authHeader.slice('Bearer '.length).trim();

  if (!token) {
    throw new UnauthorizedError('Missing access token');
  }

  // verifyToken throws UnauthorizedError on missing/invalid/expired tokens.
  return tokenService.verifyToken(token);
}

/**
 * Optionally resolves an authenticated user from `Authorization: Bearer <token>`.
 *
 * Used by endpoints like `POST /auth/invitations/accept` that are reachable by both
 * unauthenticated invitees and already-signed-in platform users: if a valid Bearer
 * token is present, returns its verified payload; if absent or expired, returns `null`
 * instead of failing the request upfront.
 */
export function tryResolveAuthenticatedUser(
  req: Request,
  tokenService: ITokenVerifier,
): TokenPayload | null {
  const authHeader = req.headers.authorization;
  if (!authHeader?.toLowerCase().startsWith('bearer ')) {
    return null;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return null;
  }

  try {
    return tokenService.verifyToken(token);
  } catch {
    return null;
  }
}
