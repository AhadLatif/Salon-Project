export interface CreateOtpParams {
  userId: string;
  tokenType: 'email_verification' | 'password_reset' | 'email_change' | 'magic_link' | 'invitation';
  tokenHash: string;
  expiresAt: Date;
  context?: Record<string, unknown> | null;
}

export interface ActiveOtpEntity {
  id: string;
  userId: string;
  tokenType: string;
  tokenHash: string;
  expiresAt: Date;
  consumedAt: Date | null;
  createdAt: Date;
  context?: Record<string, unknown> | null;
}

export interface IOtpRepository {
  /**
   * Persists a new hashed OTP token record.
   */
  create(params: CreateOtpParams): Promise<void>;

  /**
   * Finds the most recent active, unconsumed token for a given user and token type.
   */
  findActiveOtp(
    userId: string,
    tokenType: 'email_verification' | 'password_reset',
  ): Promise<ActiveOtpEntity | null>;

  /**
   * Marks a token record as consumed.
   */
  consume(id: string): Promise<void>;

  /**
   * Records a failed attempt for an active OTP and consumes it if the threshold is reached.
   */
  recordFailedAttempt(id: string, currentAttempts: number): Promise<void>;

  /**
   * Invalidates all existing unconsumed tokens for a user and token type (e.g. on resend).
   */
  invalidateAllActive(
    userId: string,
    tokenType: 'email_verification' | 'password_reset',
  ): Promise<void>;
}
