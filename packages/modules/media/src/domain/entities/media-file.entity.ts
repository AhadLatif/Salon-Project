export type MediaStatus = 'uploading' | 'available' | 'processing' | 'failed' | 'deleted';

export interface MediaFileEntity {
  id: string;
  businessId: string | null;
  uploadedByUserId: string | null;
  originalFilename: string;
  storageKey: string;
  mimeType: string;
  fileSizeBytes: number;
  checksumSha256: string;
  status: MediaStatus;
  createdAt: Date;
  updatedAt: Date;
}
