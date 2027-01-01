import type { BusinessEntity } from '../../domain/entities/business.entity.js';
import type { BusinessWithLogo } from '../use-cases/set-business-logo.use-case.js';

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
  logoMediaId: string | null;
  logoUrl: string | null;
  verifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Formats a business entity (with optional resolved brand logo) into the public response object.
 */
export function toBusinessResponse(business: BusinessEntity | BusinessWithLogo): BusinessResponse {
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
    logoMediaId: 'logoMediaId' in business ? business.logoMediaId : null,
    logoUrl: 'logoUrl' in business ? business.logoUrl : null,
    verifiedAt: business.verifiedAt,
    createdAt: business.createdAt,
    updatedAt: business.updatedAt,
  };
}
