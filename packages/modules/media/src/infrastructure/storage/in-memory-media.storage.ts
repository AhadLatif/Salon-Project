import type {
  IMediaStorage,
  PutMediaObjectInput,
} from '../../application/ports/media-storage.port.js';
import { assertValidStorageKey, joinPublicUrl, normalizeBaseUrl } from './storage-key.util.js';

export interface StoredMemoryObject {
  body: Buffer;
  contentType: string;
}

export class InMemoryMediaStorage implements IMediaStorage {
  private readonly objects = new Map<string, StoredMemoryObject>();
  private readonly publicBaseUrl: string;

  constructor(publicBaseUrl = 'http://memory.local/uploads') {
    this.publicBaseUrl = normalizeBaseUrl(publicBaseUrl);
  }

  async putObject({ key, body, contentType }: PutMediaObjectInput): Promise<void> {
    const validKey = assertValidStorageKey(key);
    this.objects.set(validKey, {
      body: Buffer.from(body),
      contentType,
    });
  }

  async deleteObject(key: string): Promise<void> {
    const validKey = assertValidStorageKey(key);
    this.objects.delete(validKey);
  }

  getPublicUrl(key: string): string {
    const validKey = assertValidStorageKey(key);
    return joinPublicUrl(this.publicBaseUrl, validKey);
  }

  has(key: string): boolean {
    return this.objects.has(key);
  }

  get(key: string): StoredMemoryObject | undefined {
    const entry = this.objects.get(key);
    if (!entry) {
      return undefined;
    }
    return {
      body: Buffer.from(entry.body),
      contentType: entry.contentType,
    };
  }

  clear(): void {
    this.objects.clear();
  }
}
