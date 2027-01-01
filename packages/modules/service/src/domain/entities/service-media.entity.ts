export type ServiceMediaPurpose = 'cover_image' | 'gallery_image';

/**
 * Represents a cover or gallery image attached to a salon service.
 * Maps 1:1 to the `service_media` pivot table.
 */
export interface ServiceMediaEntity {
  businessId: string;
  serviceId: string;
  mediaFileId: string;
  purpose: ServiceMediaPurpose;
  sortOrder: number;
  isPrimary: boolean;
}
