/**
 * Represents a menu category for salon services (e.g., "Hair", "Nails", "Color").
 * Maps 1:1 to `service_categories`, grouping services on the booking menu by displayOrder.
 */
export interface ServiceCategoryEntity {
  id: string;
  businessId: string;
  name: string;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
