export interface PutMediaObjectInput {
  key: string;
  body: Buffer;
  contentType: string;
}

export interface IMediaStorage {
  putObject(input: PutMediaObjectInput): Promise<void>;
  deleteObject(key: string): Promise<void>;
  getPublicUrl(key: string): string;
}
