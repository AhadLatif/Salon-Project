export type BusinessStatus = 'pending' | 'active' | 'suspended' | 'archived';

/**
 * Represents a salon business tenant in the system.
 * Maps 1:1 to the `businesses` table without synthetic join columns like ownerId,
 * because business ownership and roles are managed separately in the RBAC membership table.
 */
export interface BusinessEntity {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  email: string;
  phoneNumber: string;
  status: BusinessStatus;
  isPublished: boolean;
  socialLinks: Record<string, string> | null;
  verifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
