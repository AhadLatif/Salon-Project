import type { UserEntity } from '../../domain/entities/user.entity.js';

/**
 * Public response format for authenticated user profiles.
 * Sanitizes user data (excluding password hashes and session keys) and computes
 * convenience fields like `fullName` and `emailVerified` for the frontend.
 */
export interface AuthUserResponse {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  emailVerified: boolean;
}

export function toAuthUserResponse(user: UserEntity): AuthUserResponse {
  return {
    id: user.id,
    email: user.primaryEmail,
    firstName: user.firstName,
    lastName: user.lastName,
    fullName: `${user.firstName} ${user.lastName}`.trim(),
    phone: user.primaryPhone,
    avatarUrl: user.avatarUrl,
    emailVerified: Boolean(user.emailVerifiedAt),
  };
}
