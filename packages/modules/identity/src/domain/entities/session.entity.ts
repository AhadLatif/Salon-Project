/**
 * Represents an authenticated user device session.
 * Tracks hashed refresh tokens, client IP, device metadata, and expiration.
 */
export interface SessionEntity {
  id: string;
  userId: string;
  authProviderId: string;
  refreshTokenHash: string;
  /**
   * Hash of the refresh token that was most recently rotated away.
   *
   * Why we keep it: after rotation the `refreshTokenHash` column holds the NEW token, so the OLD token
   * would be unrecognisable — and an unrecognisable token is indistinguishable from a random string.
   * Keeping the previous hash lets us answer the only question that matters for theft detection:
   * "was this token already exchanged?" (see `RefreshTokenUseCase` reuse detection).
   */
  previousRefreshTokenHash: string | null;
  deviceName: string | null;
  deviceType: 'desktop' | 'mobile' | 'tablet' | 'unknown';
  userAgent: string | null;
  createdIp: string | null;
  lastIp: string | null;
  expiresAt: Date;
  lastUsedAt: Date;
  revokedAt: Date | null;
  /**
   * Mirrors the `session_revoke_reason` Postgres enum exactly. It must NOT grow a `'rotated'` member:
   * rotation does not revoke a session (the session stays alive and simply holds a new hash), and a type
   * that promises a value the database enum rejects would only compile a runtime failure.
   */
  revokeReason: 'logout' | 'logout_all' | 'compromised' | 'expired' | 'admin' | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Pure predicate verifying whether a session is currently active (unrevoked and unexpired).
 */
export function isSessionActive(session: SessionEntity): boolean {
  return !session.revokedAt && session.expiresAt > new Date();
}
