import type { ServiceCategoryEntity } from '../../domain/entities/service-category.entity.js';

/**
 * Public response format for service categories.
 * Maps category records to the API shape, preserving sort order and catalog visibility.
 */
export interface ServiceCategoryResponse {
  id: string;
  businessId: string;
  name: string;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function toServiceCategoryResponse(
  category: ServiceCategoryEntity,
): ServiceCategoryResponse {
  return {
    id: category.id,
    businessId: category.businessId,
    name: category.name,
    description: category.description,
    displayOrder: category.displayOrder,
    isActive: category.isActive,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  };
}
