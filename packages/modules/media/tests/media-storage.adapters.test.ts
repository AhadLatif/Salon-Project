import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMediaStorage } from '../src/infrastructure/storage/create-media-storage.js';
import { InMemoryMediaStorage } from '../src/infrastructure/storage/in-memory-media.storage.js';
import { LocalMediaStorage } from '../src/infrastructure/storage/local-media.storage.js';
import {
  type S3CommandSender,
  S3MediaStorage,
} from '../src/infrastructure/storage/s3-media.storage.js';

describe('media storage adapters', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  describe('InMemoryMediaStorage', () => {
    it('stores, inspects, formats URLs, deletes, and clears objects', async () => {
      const storage = new InMemoryMediaStorage('http://memory.local/uploads/');
      const key = 'tenants/biz-1/media-1.png';
      const body = Buffer.from([1, 2, 3, 4]);

      await storage.putObject({ key, body, contentType: 'image/png' });

      expect(storage.has(key)).toBe(true);
      expect(storage.get(key)).toEqual({ body, contentType: 'image/png' });
      expect(storage.getPublicUrl(key)).toBe(
        'http://memory.local/uploads/tenants/biz-1/media-1.png',
      );

      await storage.deleteObject(key);
      expect(storage.has(key)).toBe(false);
      expect(storage.get(key)).toBeUndefined();

      await storage.putObject({ key, body, contentType: 'image/png' });
      storage.clear();
      expect(storage.has(key)).toBe(false);
    });
  });

  describe('LocalMediaStorage', () => {
    it('writes, deletes, ignores ENOENT on delete, and formats public URLs', async () => {
      const tempDir = await mkdtemp(path.join(os.tmpdir(), 'salon-media-test-'));
      tempDirs.push(tempDir);

      const storage = new LocalMediaStorage({
        localDir: tempDir,
        publicBaseUrl: 'http://localhost:3000/uploads/',
      });
      const key = 'tenants/biz-1/media-1.jpg';
      const body = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);

      await storage.putObject({ key, body, contentType: 'image/jpeg' });
      const written = await readFile(path.join(tempDir, 'tenants', 'biz-1', 'media-1.jpg'));
      expect(written.equals(body)).toBe(true);
      expect(storage.getPublicUrl(key)).toBe(
        'http://localhost:3000/uploads/tenants/biz-1/media-1.jpg',
      );

      await storage.deleteObject(key);
      // Deleting an already-absent key must succeed idempotently (ignores ENOENT).
      await expect(storage.deleteObject(key)).resolves.toBeUndefined();
    });

    it('rejects path traversal keys on put, delete, and getPublicUrl', async () => {
      const tempDir = await mkdtemp(path.join(os.tmpdir(), 'salon-media-test-'));
      tempDirs.push(tempDir);

      const storage = new LocalMediaStorage({
        localDir: tempDir,
        publicBaseUrl: 'http://localhost:3000/uploads',
      });

      const unsafeKeys = ['../escape.jpg', 'tenants/../../escape.jpg', '/etc/passwd', 'a\\b.jpg'];

      for (const unsafeKey of unsafeKeys) {
        await expect(
          storage.putObject({
            key: unsafeKey,
            body: Buffer.from([1, 2, 3]),
            contentType: 'image/jpeg',
          }),
        ).rejects.toThrow();
        await expect(storage.deleteObject(unsafeKey)).rejects.toThrow();
        expect(() => storage.getPublicUrl(unsafeKey)).toThrow();
      }
    });
  });

  describe('S3MediaStorage', () => {
    it('sends PutObjectCommand and DeleteObjectCommand with expected parameters and formats public URLs', async () => {
      const send = vi.fn<S3CommandSender['send']>().mockResolvedValue({});
      const storage = new S3MediaStorage({
        bucket: 'salon-media-prod',
        region: 'auto',
        endpoint: 'https://account.r2.cloudflarestorage.com',
        accessKeyId: 'test-key',
        secretAccessKey: 'test-secret',
        publicBaseUrl: 'https://cdn.salon.example/',
        client: { send },
      });

      const key = 'tenants/biz-1/media-1.webp';
      const body = Buffer.from([10, 20, 30]);

      await storage.putObject({ key, body, contentType: 'image/webp' });
      expect(send).toHaveBeenCalledTimes(1);
      const putCommand = send.mock.calls[0]?.[0];
      expect(putCommand).toBeInstanceOf(PutObjectCommand);
      expect((putCommand as PutObjectCommand).input).toMatchObject({
        Bucket: 'salon-media-prod',
        Key: key,
        Body: body,
        ContentType: 'image/webp',
      });

      expect(storage.getPublicUrl(key)).toBe(
        'https://cdn.salon.example/tenants/biz-1/media-1.webp',
      );

      await storage.deleteObject(key);
      expect(send).toHaveBeenCalledTimes(2);
      const deleteCommand = send.mock.calls[1]?.[0];
      expect(deleteCommand).toBeInstanceOf(DeleteObjectCommand);
      expect((deleteCommand as DeleteObjectCommand).input).toEqual({
        Bucket: 'salon-media-prod',
        Key: key,
      });
    });
  });

  describe('createMediaStorage', () => {
    it('selects the concrete adapter for memory, local, and s3 configs', () => {
      const memory = createMediaStorage({
        driver: 'memory',
        localDir: '.local-uploads',
        publicBaseUrl: 'http://memory.local/uploads',
        s3: { region: 'auto' },
      });
      expect(memory).toBeInstanceOf(InMemoryMediaStorage);

      const local = createMediaStorage({
        driver: 'local',
        localDir: '.local-uploads',
        publicBaseUrl: 'http://localhost:3000/uploads',
        s3: { region: 'auto' },
      });
      expect(local).toBeInstanceOf(LocalMediaStorage);

      const s3 = createMediaStorage({
        driver: 's3',
        localDir: '.local-uploads',
        publicBaseUrl: 'https://cdn.salon.example',
        s3: {
          region: 'auto',
          endpoint: 'https://account.r2.cloudflarestorage.com',
          bucket: 'salon-media',
          accessKeyId: 'key',
          secretAccessKey: 'secret',
        },
      });
      expect(s3).toBeInstanceOf(S3MediaStorage);
    });

    it('fails closed if s3 driver is requested with incomplete credentials', () => {
      expect(() =>
        createMediaStorage({
          driver: 's3',
          localDir: '.local-uploads',
          publicBaseUrl: 'https://cdn.salon.example',
          s3: { region: 'auto' },
        }),
      ).toThrow(/Storage misconfiguration/);
    });
  });
});
