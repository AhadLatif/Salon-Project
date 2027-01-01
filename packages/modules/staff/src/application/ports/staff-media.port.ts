/**
 * Narrow media asset projection required by the Staff module.
 * Structurally satisfied by `@salon/media`'s `ResolvedMediaAsset` via DI at `apps/api`.
 */
export interface MediaAssetSummary {
  id: string;
  businessId: string | null;
  mimeType: string;
  fileSizeBytes: number;
  url: string;
}

/**
 * Consumer port for validating tenant-owned media assets and resolving public URLs.
 * Declared by `@salon/staff` and fulfilled by `@salon/media`'s `MediaQueryService` at `apps/api`.
 */
export interface IStaffMediaPort {
  assertTenantMediaAvailable(businessId: string, mediaId: string): Promise<MediaAssetSummary>;
  getTenantMediaByIds(
    businessId: string,
    mediaIds: string[],
  ): Promise<Map<string, MediaAssetSummary>>;
}
