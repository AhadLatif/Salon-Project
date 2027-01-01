import { describe, expect, it } from 'vitest';
import { environmentSchema, resolveStorageDriver } from '../src/schema.js';

const baseEnv = {
  JWT_SECRET: 'super_secret_password_1234567890abcd',
  DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/salon',
};

describe('environmentSchema storage validation', () => {
  it('defaults to local storage in development and memory storage in test', () => {
    const devResult = environmentSchema.safeParse({ ...baseEnv, NODE_ENV: 'development' });
    expect(devResult.success).toBe(true);
    if (devResult.success) {
      expect(resolveStorageDriver(devResult.data)).toBe('local');
      expect(devResult.data.STORAGE_LOCAL_DIR).toBe('.local-uploads');
      expect(devResult.data.MEDIA_MAX_FILE_SIZE_BYTES).toBe(5 * 1024 * 1024);
    }

    const testResult = environmentSchema.safeParse({ ...baseEnv, NODE_ENV: 'test' });
    expect(testResult.success).toBe(true);
    if (testResult.success) {
      expect(resolveStorageDriver(testResult.data)).toBe('memory');
    }
  });

  it('fails closed in production when local or memory storage is requested', () => {
    for (const driver of ['local', 'memory'] as const) {
      const result = environmentSchema.safeParse({
        ...baseEnv,
        NODE_ENV: 'production',
        STORAGE_DRIVER: driver,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some((issue) => issue.path.includes('STORAGE_DRIVER'))).toBe(
          true,
        );
      }
    }
  });

  it('fails closed when effective storage driver is s3 and credentials are missing', () => {
    const result = environmentSchema.safeParse({
      ...baseEnv,
      NODE_ENV: 'production',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const missingPaths = new Set(result.error.issues.map((issue) => issue.path[0]));
      expect(missingPaths.has('STORAGE_ENDPOINT')).toBe(true);
      expect(missingPaths.has('STORAGE_BUCKET')).toBe(true);
      expect(missingPaths.has('STORAGE_ACCESS_KEY_ID')).toBe(true);
      expect(missingPaths.has('STORAGE_SECRET_ACCESS_KEY')).toBe(true);
      expect(missingPaths.has('STORAGE_PUBLIC_BASE_URL')).toBe(true);
    }
  });

  it('accepts valid production s3 configuration', () => {
    const result = environmentSchema.safeParse({
      ...baseEnv,
      NODE_ENV: 'production',
      STORAGE_DRIVER: 's3',
      STORAGE_ENDPOINT: 'https://account.r2.cloudflarestorage.com',
      STORAGE_BUCKET: 'salon-media-prod',
      STORAGE_REGION: 'auto',
      STORAGE_ACCESS_KEY_ID: 'r2-access-key',
      STORAGE_SECRET_ACCESS_KEY: 'r2-secret-key',
      STORAGE_PUBLIC_BASE_URL: 'https://media.salon.example',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(resolveStorageDriver(result.data)).toBe('s3');
    }
  });

  it('rejects MEDIA_MAX_FILE_SIZE_BYTES outside [1, 25 MB]', () => {
    expect(
      environmentSchema.safeParse({
        ...baseEnv,
        NODE_ENV: 'development',
        MEDIA_MAX_FILE_SIZE_BYTES: '0',
      }).success,
    ).toBe(false);

    expect(
      environmentSchema.safeParse({
        ...baseEnv,
        NODE_ENV: 'development',
        MEDIA_MAX_FILE_SIZE_BYTES: String(25 * 1024 * 1024 + 1),
      }).success,
    ).toBe(false);
  });
});
