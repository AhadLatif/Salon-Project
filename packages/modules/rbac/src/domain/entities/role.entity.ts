/**
 * Represents a salon access role (e.g., Owner, Manager, Stylist, or custom role).
 * Combines `business_roles` with its assigned permissions so middleware can verify
 * staff capabilities before allowing access to restricted endpoints.
 */
export interface RoleEntity {
  id: string;
  businessId: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  displayOrder: number;
  permissions: string[];
  createdAt: Date;
  updatedAt: Date;
}
