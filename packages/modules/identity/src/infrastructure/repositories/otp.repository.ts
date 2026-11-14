import { type db, userTokens } from '@salon/database';
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import type {
  ActiveOtpEntity,
  CreateOtpParams,
  IOtpRepository,
} from '../../application/ports/otp-repository.port.js';

export class OtpRepository implements IOtpRepository {
  constructor(private readonly database: typeof db) {}

  async create(params: CreateOtpParams): Promise<void> {
    await this.database.insert(userTokens).values({
      userId: params.userId,
      tokenType: params.tokenType,
      tokenHash: params.tokenHash,
      expiresAt: params.expiresAt,
      context: params.context ?? null,
    });
  }

  async findActiveOtp(
    userId: string,
    tokenType: 'email_verification' | 'password_reset',
  ): Promise<ActiveOtpEntity | null> {
    const [record] = await this.database
      .select({
        id: userTokens.id,
        userId: userTokens.userId,
        tokenType: userTokens.tokenType,
        tokenHash: userTokens.tokenHash,
        expiresAt: userTokens.expiresAt,
        consumedAt: userTokens.consumedAt,
        createdAt: userTokens.createdAt,
        context: userTokens.context,
      })
      .from(userTokens)
      .where(
        and(
          eq(userTokens.userId, userId),
          eq(userTokens.tokenType, tokenType),
          isNull(userTokens.consumedAt),
          gt(userTokens.expiresAt, new Date()),
        ),
      )
      .orderBy(desc(userTokens.createdAt))
      .limit(1);

    if (!record || !record.userId) return null;

    return {
      ...record,
      userId: record.userId,
      context: (record.context as Record<string, unknown> | null) ?? null,
    };
  }

  async recordFailedAttempt(id: string, currentAttempts: number): Promise<void> {
    const nextAttempts = currentAttempts + 1;
    if (nextAttempts >= 5) {
      await this.consume(id);
    } else {
      await this.database
        .update(userTokens)
        .set({
          context: sql`jsonb_set(COALESCE(${userTokens.context}, '{}'::jsonb), '{attempts}', ${nextAttempts}::text::jsonb)`,
        })
        .where(eq(userTokens.id, id));
    }
  }

  async consume(id: string): Promise<void> {
    const now = new Date();
    await this.database
      .update(userTokens)
      .set({ consumedAt: sql`LEAST(${now}, ${userTokens.expiresAt})` })
      .where(eq(userTokens.id, id));
  }

  async invalidateAllActive(
    userId: string,
    tokenType: 'email_verification' | 'password_reset',
  ): Promise<void> {
    const now = new Date();
    await this.database
      .update(userTokens)
      .set({ consumedAt: sql`LEAST(${now}, ${userTokens.expiresAt})` })
      .where(
        and(
          eq(userTokens.userId, userId),
          eq(userTokens.tokenType, tokenType),
          isNull(userTokens.consumedAt),
          gt(userTokens.expiresAt, now),
        ),
      );
  }
}
