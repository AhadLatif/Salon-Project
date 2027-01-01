export interface UploadedPersonalMedia {
  id: string;
  businessId: string | null;
  mimeType: string;
  fileSizeBytes: number;
  url: string;
}

/**
 * Narrow consumer port for uploading and removing personal user avatar assets.
 * Structurally satisfied by `@salon/media`'s `MediaQueryService` and wired at `apps/api`.
 */
export interface IUserAvatarMediaPort {
  uploadPersonalImage(input: {
    userId: string;
    buffer: Buffer;
    originalFilename?: string | undefined;
  }): Promise<UploadedPersonalMedia>;
  deletePersonalImage(userId: string, mediaId: string): Promise<void>;
}
