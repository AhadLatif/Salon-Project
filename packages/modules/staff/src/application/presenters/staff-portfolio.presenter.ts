import type { StaffPortfolioEntity } from '../../domain/entities/staff-portfolio.entity.js';

export interface ResolvedStaffPortfolioItem extends StaffPortfolioEntity {
  url: string | null;
  mimeType: string | null;
  fileSizeBytes: number | null;
}

/**
 * Explicit allow-list response shape for staff portfolio items (DECISION-008).
 */
export interface StaffPortfolioItemResponse {
  staffMemberId: string;
  mediaFileId: string;
  serviceId: string | null;
  caption: string | null;
  displayOrder: number;
  url: string | null;
  mimeType: string | null;
  fileSizeBytes: number | null;
}

export function toStaffPortfolioItemResponse(
  item: ResolvedStaffPortfolioItem,
): StaffPortfolioItemResponse {
  return {
    staffMemberId: item.staffMemberId,
    mediaFileId: item.mediaFileId,
    serviceId: item.serviceId,
    caption: item.caption,
    displayOrder: item.displayOrder,
    url: item.url,
    mimeType: item.mimeType,
    fileSizeBytes: item.fileSizeBytes,
  };
}
