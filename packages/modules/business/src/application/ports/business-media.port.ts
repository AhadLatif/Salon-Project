export interface MediaAssetSummary {
  id: string;
  businessId: string | null;
  mimeType: string;
  fileSizeBytes: number;
  url: string;
}

/**
 * Narrow structural port satisfied by `@salon/media`'s `MediaQueryService` at the
 * API composition root. Keeps `@salon/business` decoupled from `@salon/media`.
 */
export interface IBusinessMediaPort {
  assertTenantMediaAvailable(businessId: string, mediaId: string): Promise<MediaAssetSummary>;
  getTenantMediaByIds(
    businessId: string,
    mediaIds: string[],
  ): Promise<Map<string, MediaAssetSummary>>;
}
