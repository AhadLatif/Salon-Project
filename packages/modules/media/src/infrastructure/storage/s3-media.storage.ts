import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { ExternalServiceError } from '@salon/shared';
import type {
  IMediaStorage,
  PutMediaObjectInput,
} from '../../application/ports/media-storage.port.js';
import { assertValidStorageKey, joinPublicUrl, normalizeBaseUrl } from './storage-key.util.js';

export interface S3CommandSender {
  send(command: PutObjectCommand | DeleteObjectCommand): Promise<unknown>;
}

export interface S3MediaStorageOptions {
  bucket: string;
  publicBaseUrl: string;
  region: string;
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle?: boolean | undefined;
  client?: S3CommandSender | undefined;
}

export class S3MediaStorage implements IMediaStorage {
  private readonly bucket: string;
  private readonly publicBaseUrl: string;
  private readonly client: S3CommandSender;

  constructor(options: S3MediaStorageOptions) {
    if (!options.bucket.trim()) {
      throw new Error('S3MediaStorage requires a non-empty bucket.');
    }

    this.bucket = options.bucket.trim();
    this.publicBaseUrl = normalizeBaseUrl(options.publicBaseUrl);
    this.client =
      options.client ??
      new S3Client({
        region: options.region,
        endpoint: options.endpoint,
        forcePathStyle: options.forcePathStyle ?? true,
        credentials: {
          accessKeyId: options.accessKeyId,
          secretAccessKey: options.secretAccessKey,
        },
      });
  }

  async putObject({ key, body, contentType }: PutMediaObjectInput): Promise<void> {
    const validKey = assertValidStorageKey(key);
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: validKey,
      Body: body,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    });

    try {
      await this.client.send(command);
    } catch (error: unknown) {
      throw new ExternalServiceError('Failed to upload media object to S3 storage.', error);
    }
  }

  async deleteObject(key: string): Promise<void> {
    const validKey = assertValidStorageKey(key);
    const command = new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: validKey,
    });

    try {
      await this.client.send(command);
    } catch (error: unknown) {
      throw new ExternalServiceError('Failed to delete media object from S3 storage.', error);
    }
  }

  getPublicUrl(key: string): string {
    const validKey = assertValidStorageKey(key);
    return joinPublicUrl(this.publicBaseUrl, validKey);
  }
}
