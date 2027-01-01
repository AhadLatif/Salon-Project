export type BranchMediaPurpose = 'cover_image' | 'gallery_image';

/**
 * Represents a row in the `branch_media` table linking a branch to a tenant media asset
 * for its venue cover image or gallery.
 */
export interface BranchMediaEntity {
  businessId: string;
  branchId: string;
  mediaFileId: string;
  purpose: BranchMediaPurpose;
  sortOrder: number;
  isPrimary: boolean;
  createdAt: Date;
  updatedAt: Date;
}
