import { type db, userTokens } from '@salon/database';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import type {
  CreateInvitationTokenData,
  IInvitationTokenRepository,
  InvitationTokenContext,
  InvitationTokenRecord,
} from '../../application/ports/invitation-token-repository.port.js';

function toInvitationContext(value: unknown): InvitationTokenContext | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;
  if (
    typeof record.businessId !== 'string' ||
    typeof record.businessName !== 'string' ||
    typeof record.businessMemberId !== 'string' ||
    typeof record.roleId !== 'string' ||
    typeof record.roleName !== 'string' ||
    typeof record.email !== 'string'
  ) {
    return null;
  }

  return {
    businessId: record.businessId,
    businessName: record.businessName,
    businessMemberId: record.businessMemberId,
    roleId: record.roleId,
    roleName: record.roleName,
    email: record.email,
    firstName: typeof record.firstName === 'string' ? record.firstName : 'Team',
    lastName: typeof record.lastName === 'string' ? record.lastName : 'Member',
  };
}

function toInvitationTokenRecord(
  row: typeof userTokens.$inferSelect,
): InvitationTokenRecord | null {
  const context = toInvitationContext(row.context);
  if (!context) return null;

  return {
    id: row.id,
    userId: row.userId,
    tokenHash: row.tokenHash,
    expiresAt: row.expiresAt,
    consumedAt: row.consumedAt,
    context,
    createdAt: row.createdAt,
  };
}

export class InvitationTokenRepository implements IInvitationTokenRepository {
  constructor(private readonly database: typeof db) {}

  async create(data: CreateInvitationTokenData): Promise<InvitationTokenRecord> {
    const [inserted] = await this.database
      .insert(userTokens)
      .values({
        userId: data.userId,
        tokenType: 'invitation',
        tokenHash: data.tokenHash,
        expiresAt: data.expiresAt,
        context: data.context,
      })
      .returning();

    if (!inserted) {
      throw new Error('Failed to persist staff invitation token.');
    }

    const mapped = toInvitationTokenRecord(inserted);
    if (!mapped) {
      throw new Error('Persisted staff invitation token context failed narrowing.');
    }

    return mapped;
  }

  async invalidateActiveForBusiness(businessId: string, businessMemberId: string): Promise<void> {
    const now = new Date();
    await this.database
      .update(userTokens)
      .set({
        // Clamped via LEAST(now, expires_at) to satisfy chk_user_tokens_consumed
        consumedAt: sql`LEAST(${now}, ${userTokens.expiresAt})`,
      })
      .where(
        and(
          eq(userTokens.tokenType, 'invitation'),
          isNull(userTokens.consumedAt),
          sql`${userTokens.context}->>'businessId' = ${businessId}`,
          sql`${userTokens.context}->>'businessMemberId' = ${businessMemberId}`,
        ),
      );
  }

  async findActiveByHash(tokenHash: string): Promise<InvitationTokenRecord | null> {
    const now = new Date();
    const [row] = await this.database
      .select()
      .from(userTokens)
      .where(
        and(
          eq(userTokens.tokenHash, tokenHash),
          eq(userTokens.tokenType, 'invitation'),
          isNull(userTokens.consumedAt),
          gt(userTokens.expiresAt, now),
        ),
      )
      .limit(1);

    if (!row) return null;

    return toInvitationTokenRecord(row);
  }

  /**
   * Atomically consumes an active invitation token using Compare-And-Swap (`consumedAt IS NULL`
   * and `expiresAt > now`). Guarantees at-most-once acceptance even under concurrent requests.
   */
  async consumeByIdAtomic(id: string): Promise<InvitationTokenRecord | null> {
    const now = new Date();
    const [consumed] = await this.database
      .update(userTokens)
      .set({
        consumedAt: sql`LEAST(${now}, ${userTokens.expiresAt})`,
      })
      .where(
        and(
          eq(userTokens.id, id),
          eq(userTokens.tokenType, 'invitation'),
          isNull(userTokens.consumedAt),
          gt(userTokens.expiresAt, now),
        ),
      )
      .returning();

    if (!consumed) return null;

    return toInvitationTokenRecord(consumed);
  }
}
