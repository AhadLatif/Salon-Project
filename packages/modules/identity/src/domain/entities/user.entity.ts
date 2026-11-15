/**
 * Represents a registered user account across the platform (clients, salon staff, and owners).
 * Maps 1:1 to the `users` table without derived fields like `fullName`, which are computed
 * dynamically by presenters when formatting API responses.
 */
export interface UserEntity {
  id: string;
  firstName: string;
  lastName: string;
  primaryEmail: string;
  primaryPhone: string | null;
  avatarUrl: string | null;
  status: 'active' | 'suspended' | 'deleted';
  emailVerifiedAt: Date | null;
  phoneVerifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
