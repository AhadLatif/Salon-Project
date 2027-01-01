import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type {
  IMediaStorage,
  PutMediaObjectInput,
} from '../../application/ports/media-storage.port.js';
import { assertValidStorageKey, joinPublicUrl, normalizeBaseUrl } from './storage-key.util.js';

export interface LocalMediaStorageOptions {
  localDir: string;
  publicBaseUrl: string;
}

export class LocalMediaStorage implements IMediaStorage {
  private readonly rootDir: string;
  private readonly publicBaseUrl: string;

  constructor(options: LocalMediaStorageOptions) {
    if (!options.localDir.trim()) {
      throw new Error('LocalMediaStorage requires a non-empty localDir.');
    }
    this.rootDir = path.resolve(options.localDir);
    this.publicBaseUrl = normalizeBaseUrl(options.publicBaseUrl);
  }

  private resolveSafePath(key: string): string {
    const validKey = assertValidStorageKey(key);
    const resolved = path.resolve(this.rootDir, validKey);
    const relative = path.relative(this.rootDir, resolved);

    if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) {
      throw new Error('Invalid storage key: resolved path escapes local storage root.');
    }

    return resolved;
  }

  async putObject({ key, body }: PutMediaObjectInput): Promise<void> {
    const filePath = this.resolveSafePath(key);
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, body);
  }

  async deleteObject(key: string): Promise<void> {
    const filePath = this.resolveSafePath(key);
    try {
      await unlink(filePath);
    } catch (error: unknown) {
      const code = (error as NodeJS.ErrnoException | null)?.code;
      if (code !== 'ENOENT') {
        throw error;
      }
    }
  }

  getPublicUrl(key: string): string {
    const validKey = assertValidStorageKey(key);
    return joinPublicUrl(this.publicBaseUrl, validKey);
  }
}
