export type BusinessMediaPurpose = 'logo';

/**
 * Represents a row in the `business_media` table linking a business tenant
 * to a business-level media asset (brand logo).
 */
export interface BusinessMediaEntity {
  businessId: string;
  mediaFileId: string;
  purpose: BusinessMediaPurpose;
  createdAt: Date;
  updatedAt: Date;
}
