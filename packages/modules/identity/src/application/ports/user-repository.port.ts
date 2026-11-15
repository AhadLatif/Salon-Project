import type { UserEntity } from '../../domain/entities/user.entity.js';

/**
 * Data required to create a new user account with email authentication.
 *
 * Excludes generated database columns (id, timestamps, status) and allows optional profile fields.
 */
export type NewUserPayload = Omit<
  UserEntity,
  | 'id'
  | 'createdAt'
  | 'updatedAt'
  | 'status'
  | 'primaryPhone'
  | 'avatarUrl'
  | 'emailVerifiedAt'
  | 'phoneVerifiedAt'
> &
  Partial<
    Pick<UserEntity, 'primaryPhone' | 'avatarUrl' | 'emailVerifiedAt' | 'phoneVerifiedAt'>
  > & {
    status?: 'active' | 'suspended' | 'deleted';
  };

export interface IUserRepository {
  findByEmail(email: string): Promise<UserEntity | null>;
  findById(id: string): Promise<UserEntity | null>;
  createWithEmailAuth(userData: NewUserPayload, passwordHash: string): Promise<UserEntity>;
  /** Compensating delete if downstream onboarding/activation fails immediately after user creation. */
  deleteById?(userId: string): Promise<void>;
  /** Resolves primaryEmail for a batch of user IDs (used to enrich staff directory responses). */
  findEmailsByIds?(userIds: string[]): Promise<Map<string, string>>;
  findUserPassword(userId: string): Promise<string | null>;
  findEmailAuthProvider(userId: string): Promise<string | null>;
  markEmailVerified(userId: string): Promise<void>;
  updateProfile(
    userId: string,
    data: {
      firstName?: string;
      lastName?: string;
      primaryPhone?: string | null;
      avatarUrl?: string | null;
    },
  ): Promise<UserEntity>;
  updatePassword(userId: string, passwordHash: string): Promise<void>;
}
