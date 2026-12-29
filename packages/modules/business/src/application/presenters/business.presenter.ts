import type { BusinessEntity } from '../../domain/entities/business.entity.js';

/**
 * Public response shape for a salon business tenant.
 * Acts as an explicit allow-list so internal database fields (like billing metadata
 * or internal flags) are never accidentally exposed in API responses.
 */
export interface BusinessResponse {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  email: string;
  phoneNumber: string;
  status: string;
  isPublished: boolean;
  socialLinks: Record<string, string> | null;
  verifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Formats a business entity into the public response object.
 */
export function toBusinessResponse(business: BusinessEntity): BusinessResponse {
  return {
    id: business.id,
    slug: business.slug,
    name: business.name,
    description: business.description,
    email: business.email,
    phoneNumber: business.phoneNumber,
    status: business.status,
    isPublished: business.isPublished,
    socialLinks: business.socialLinks,
    verifiedAt: business.verifiedAt,
    createdAt: business.createdAt,
    updatedAt: business.updatedAt,
  };
}
