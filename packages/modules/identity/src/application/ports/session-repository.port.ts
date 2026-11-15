import type { SessionEntity } from '../../domain/entities/session.entity.js';

export type SessionRevokeReason = 'logout' | 'logout_all' | 'compromised' | 'expired' | 'admin';

export interface CreateSessionData {
  userId: string;
  authProviderId: string;
  refreshTokenHash: string;
  deviceName?: string | null;
  deviceType: 'desktop' | 'mobile' | 'tablet' | 'unknown';
  userAgent?: string | null;
  createdIp?: string | null;
  expiresAt: Date;
}

/**
 * Which of a session's two stored hashes a presented refresh token matched.
 *
 * - `current`: the token is the live one — normal rotation.
 * - `rotated`: the token was already exchanged for a newer one. A caller presenting it
 *   is either a stale device or a thief replaying a stolen copy, and only the use case
 *   can tell those apart (stale clients have usually logged out; thieves have not).
 *
 * The repository reports the fact; the policy decision stays in the application layer.
 */
export type SessionTokenState = 'current' | 'rotated';

export interface SessionTokenLookup {
  session: SessionEntity;
  tokenState: SessionTokenState;
}

/**
 * Result outcomes for an atomic session token rotation attempt:
 *
 * - `rotated`: token was successfully exchanged atomically.
 * - `hash-changed`: the stored hash differs from expected, indicating concurrent token reuse.
 * - `revoked`: session was revoked prior to rotation completion.
 * - `expired`: session exceeded its TTL window.
 * - `not-found`: session record no longer exists.
 */
export type SessionRotationOutcome =
  | 'rotated'
  | 'hash-changed'
  | 'revoked'
  | 'expired'
  | 'not-found';

export interface ISessionRepository {
  create(data: CreateSessionData): Promise<SessionEntity>;
  /**
   * Finds a session by EITHER its current or its previously-rotated refresh token hash.
   * Looking up only the current hash would make reuse of an already-rotated token
   * invisible to the caller.
   */
  findByTokenHash(hash: string): Promise<SessionTokenLookup | null>;
  /**
   * Atomic compare-and-swap rotation.
   *
   * Returns a typed SessionRotationOutcome distinguishing normal expirations and revocations
   * from concurrent token reuse attempts.
   */
  rotateRefreshToken(
    sessionId: string,
    expectedHash: string,
    newHash: string,
  ): Promise<SessionRotationOutcome>;
  revoke(sessionId: string, reason: SessionRevokeReason): Promise<void>;
  revokeAllForUser(userId: string, reason: SessionRevokeReason): Promise<void>;
}
