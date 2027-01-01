import type {
  BranchMediaEntity,
  BranchMediaPurpose,
} from '../../domain/entities/branch-media.entity.js';
import type { MediaAssetSummary } from '../ports/branch-media.port.js';

export interface BranchMediaResponse {
  businessId: string;
  branchId: string;
  mediaFileId: string;
  purpose: BranchMediaPurpose;
  sortOrder: number;
  isPrimary: boolean;
  url: string;
  mimeType: string;
  fileSizeBytes: number;
  createdAt: Date;
  updatedAt: Date;
}

export function toBranchMediaResponse(
  entity: BranchMediaEntity,
  asset: MediaAssetSummary,
): BranchMediaResponse {
  return {
    businessId: entity.businessId,
    branchId: entity.branchId,
    mediaFileId: entity.mediaFileId,
    purpose: entity.purpose,
    sortOrder: entity.sortOrder,
    isPrimary: entity.isPrimary,
    url: asset.url,
    mimeType: asset.mimeType,
    fileSizeBytes: asset.fileSizeBytes,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  };
}
