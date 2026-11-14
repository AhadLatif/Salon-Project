import type { ServiceEntity } from '../../domain/entities/service.entity.js';

/**
 * Public response format for salon services.
 * Acts as an explicit allow-list so internal database tracking columns
 * don't leak into the public API.
 */
export interface ServiceResponse {
  id: string;
  businessId: string;
  categoryId: string;
  categoryName: string | null;
  name: string;
  description: string | null;
  defaultPrice: string;
  defaultDurationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  color: string | null;
  isBookable: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function toServiceResponse(
  service: ServiceEntity,
  categoryName: string | null = null,
): ServiceResponse {
  return {
    id: service.id,
    businessId: service.businessId,
    categoryId: service.categoryId,
    categoryName,
    name: service.name,
    description: service.description,
    defaultPrice: service.defaultPrice,
    defaultDurationMinutes: service.defaultDurationMinutes,
    bufferBeforeMinutes: service.bufferBeforeMinutes,
    bufferAfterMinutes: service.bufferAfterMinutes,
    color: service.color,
    isBookable: service.isBookable,
    isActive: service.isActive,
    createdAt: service.createdAt,
    updatedAt: service.updatedAt,
  };
}
