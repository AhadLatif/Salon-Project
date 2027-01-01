export interface MediaAssetSummary {
  id: string;
  businessId: string | null;
  mimeType: string;
  fileSizeBytes: number;
  url: string;
}

/**
 * Narrow structural port satisfied by `@salon/media`'s `MediaQueryService` at the
 * API composition root. Keeps `@salon/branch` decoupled from `@salon/media`.
 */
export interface IBranchMediaPort {
  assertTenantMediaAvailable(businessId: string, mediaId: string): Promise<MediaAssetSummary>;
  getTenantMediaByIds(
    businessId: string,
    mediaIds: string[],
  ): Promise<Map<string, MediaAssetSummary>>;
}
