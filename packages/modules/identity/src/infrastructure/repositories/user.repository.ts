import { type db, userAuthProviders, users } from '@salon/database';
import { and, eq, inArray, sql } from 'drizzle-orm';

import type {
  IUserRepository,
  NewUserPayload,
} from '../../application/ports/user-repository.port.js';
import type { UserEntity } from '../../domain/entities/user.entity.js';

export class UserRepository implements IUserRepository {
  constructor(private readonly database: typeof db) {}

  async findByEmail(email: string): Promise<UserEntity | null> {
    const [record] = await this.database
      .select()
      .from(users)
      .where(sql`lower(${users.primaryEmail}) = lower(${email})`);

    if (!record) return null;

    return record;
  }

  async findById(id: string): Promise<UserEntity | null> {
    const [record] = await this.database.select().from(users).where(eq(users.id, id));

    if (!record) return null;

    return record;
  }

  async deleteById(userId: string): Promise<void> {
    await this.database.delete(users).where(eq(users.id, userId));
  }

  async findEmailsByIds(userIds: string[]): Promise<Map<string, string>> {
    if (userIds.length === 0) return new Map();

    const uniqueIds = Array.from(new Set(userIds));
    const rows = await this.database
      .select({ id: users.id, primaryEmail: users.primaryEmail })
      .from(users)
      .where(inArray(users.id, uniqueIds));

    return new Map(rows.map((r) => [r.id, r.primaryEmail]));
  }

  async createWithEmailAuth(userData: NewUserPayload, passwordHash: string): Promise<UserEntity> {
    // Transaction ensures both records succeed, or neither do.
    const createdRecord = await this.database.transaction(async (tx) => {
      // 1. Insert into users table
      const [newUser] = await tx
        .insert(users)
        .values({
          firstName: userData.firstName,
          lastName: userData.lastName,
          primaryEmail: userData.primaryEmail,
          status: userData.status || 'active',
        })
        .returning();

      if (!newUser) throw new Error('Failed to create user record.');

      // 2. Insert into user_auth_providers table
      await tx.insert(userAuthProviders).values({
        userId: newUser.id,
        provider: 'email',
        providerUserId: newUser.primaryEmail, // Using email as the provider ID for standard auth
        providerEmail: newUser.primaryEmail,
        passwordHash: passwordHash,
      });

      return newUser;
    });

    // The row IS the entity now, so no wrapping or cast is needed. `fullName` used to be a getter on
    // the class; it is derived where it is consumed instead (see `toAuthUserResponse`).
    return createdRecord;
  }

  async findUserPassword(userId: string): Promise<string | null> {
    const [record] = await this.database
      .select({ password: userAuthProviders.passwordHash })
      .from(userAuthProviders)
      .where(and(eq(userAuthProviders.userId, userId), eq(userAuthProviders.provider, 'email')));

    return record?.password ?? null;
  }

  async findEmailAuthProvider(userId: string): Promise<string | null> {
    const [record] = await this.database
      .select({ id: userAuthProviders.id })
      .from(userAuthProviders)
      .where(and(eq(userAuthProviders.userId, userId), eq(userAuthProviders.provider, 'email')));

    return record?.id ?? null;
  }

  async markEmailVerified(userId: string): Promise<void> {
    await this.database
      .update(users)
      .set({ emailVerifiedAt: new Date() })
      .where(eq(users.id, userId));
  }

  async updateProfile(
    userId: string,
    data: {
      firstName?: string;
      lastName?: string;
      primaryPhone?: string | null;
      avatarUrl?: string | null;
    },
  ): Promise<UserEntity> {
    const updateValues: Record<string, unknown> = {
      updatedAt: new Date(),
    };
    if (data.firstName !== undefined) updateValues.firstName = data.firstName;
    if (data.lastName !== undefined) updateValues.lastName = data.lastName;
    if (data.primaryPhone !== undefined) updateValues.primaryPhone = data.primaryPhone;
    if (data.avatarUrl !== undefined) updateValues.avatarUrl = data.avatarUrl;

    const [updated] = await this.database
      .update(users)
      .set(updateValues)
      .where(eq(users.id, userId))
      .returning();

    if (!updated) {
      throw new Error(`User with ID ${userId} not found`);
    }

    return updated;
  }

  async updatePassword(userId: string, passwordHash: string): Promise<void> {
    await this.database
      .update(userAuthProviders)
      .set({ passwordHash, updatedAt: new Date() })
      .where(and(eq(userAuthProviders.userId, userId), eq(userAuthProviders.provider, 'email')));
  }
}
