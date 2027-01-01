import type { IMediaStorage } from '../../application/ports/media-storage.port.js';
import { InMemoryMediaStorage } from './in-memory-media.storage.js';
import { LocalMediaStorage } from './local-media.storage.js';
import { S3MediaStorage } from './s3-media.storage.js';

export interface MediaStorageFactoryConfig {
  driver: 'local' | 's3' | 'memory';
  localDir: string;
  publicBaseUrl: string;
  s3: {
    region: string;
    endpoint?: string | undefined;
    bucket?: string | undefined;
    accessKeyId?: string | undefined;
    secretAccessKey?: string | undefined;
  };
}

export function createMediaStorage(storageConfig: MediaStorageFactoryConfig): IMediaStorage {
  switch (storageConfig.driver) {
    case 'memory':
      return new InMemoryMediaStorage(storageConfig.publicBaseUrl);

    case 'local':
      return new LocalMediaStorage({
        localDir: storageConfig.localDir,
        publicBaseUrl: storageConfig.publicBaseUrl,
      });

    case 's3': {
      const { endpoint, bucket, accessKeyId, secretAccessKey, region } = storageConfig.s3;
      if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
        throw new Error(
          'Storage misconfiguration: S3 driver requires endpoint, bucket, accessKeyId, and secretAccessKey.',
        );
      }

      return new S3MediaStorage({
        region,
        endpoint,
        bucket,
        accessKeyId,
        secretAccessKey,
        publicBaseUrl: storageConfig.publicBaseUrl,
      });
    }
  }
}
