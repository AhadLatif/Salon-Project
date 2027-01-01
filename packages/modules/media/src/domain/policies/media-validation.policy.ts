import { createHash } from 'node:crypto';
import { ValidationError } from '@salon/shared';

export const ALLOWED_MEDIA_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type AllowedMediaMimeType = (typeof ALLOWED_MEDIA_MIME_TYPES)[number];
export type AllowedMediaExtension = 'jpg' | 'png' | 'webp';

export const MEDIA_MIME_TO_EXTENSION: Readonly<
  Record<AllowedMediaMimeType, AllowedMediaExtension>
> = Object.freeze({
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
});

const PNG_MAGIC_BYTES = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const MAX_ORIGINAL_FILENAME_LENGTH = 255;
const SAFE_KEY_SEGMENT_PATTERN = /^[A-Za-z0-9_-]+$/;

export interface ValidateImageUploadInput {
  buffer: Buffer;
  maxFileSizeBytes: number;
  originalFilename?: string | undefined;
}

export interface ValidatedImageUpload {
  mimeType: AllowedMediaMimeType;
  extension: AllowedMediaExtension;
  fileSizeBytes: number;
  checksumSha256: string;
  sanitizedFilename: string;
}

/**
 * Inspects binary magic bytes to determine the actual image format rather than trusting
 * client-provided Content-Type headers or file extensions.
 *
 * Explicitly rejects SVG, HTML, scripts, truncated buffers, and unsupported formats.
 */
export function detectImageMimeFromMagicBytes(buffer: Buffer): AllowedMediaMimeType | null {
  if (!Buffer.isBuffer(buffer) || buffer.length < 3) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= PNG_MAGIC_BYTES.length &&
    PNG_MAGIC_BYTES.every((byte, idx) => buffer[idx] === byte)
  ) {
    return 'image/png';
  }

  // WebP: "RIFF" <4-byte size> "WEBP"
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

/**
 * Strips path separators, traversal prefixes, and ASCII control characters from a client filename
 * and bounds its length to 255 characters for safe metadata storage.
 */
export function sanitizeOriginalFilename(
  originalFilename: string | undefined,
  fallbackExtension: AllowedMediaExtension,
): string {
  const fallback = `upload.${fallbackExtension}`;
  if (!originalFilename) {
    return fallback;
  }

  // Keep only the final path segment if a client submitted a full path.
  const segments = originalFilename.split(/[\\/]/);
  const baseSegment = segments[segments.length - 1] ?? '';

  // Remove ASCII control characters (0x00-0x1F, 0x7F) and trim whitespace.
  let cleaned = '';
  for (const char of baseSegment) {
    const code = char.charCodeAt(0);
    if (code >= 0x20 && code !== 0x7f) {
      cleaned += char;
    }
  }
  cleaned = cleaned.trim().replace(/^\.+/, '').trim();

  if (cleaned.length === 0) {
    return fallback;
  }

  if (cleaned.length <= MAX_ORIGINAL_FILENAME_LENGTH) {
    return cleaned;
  }

  return cleaned.slice(0, MAX_ORIGINAL_FILENAME_LENGTH);
}

/**
 * Zero-trust validation for an uploaded image buffer:
 * verifies non-empty payload, size limit, binary magic-byte MIME allow-list,
 * SHA-256 checksum, and sanitized metadata filename.
 */
export function validateImageUpload(input: ValidateImageUploadInput): ValidatedImageUpload {
  if (!Number.isInteger(input.maxFileSizeBytes) || input.maxFileSizeBytes <= 0) {
    throw new Error('Invalid media configuration: maxFileSizeBytes must be a positive integer.');
  }

  if (!Buffer.isBuffer(input.buffer) || input.buffer.length === 0) {
    throw new ValidationError('Uploaded file cannot be empty.');
  }

  if (input.buffer.length > input.maxFileSizeBytes) {
    throw new ValidationError(
      `Uploaded file exceeds maximum allowed size of ${input.maxFileSizeBytes} bytes.`,
      {
        maxFileSizeBytes: input.maxFileSizeBytes,
        fileSizeBytes: input.buffer.length,
      },
    );
  }

  const mimeType = detectImageMimeFromMagicBytes(input.buffer);
  if (!mimeType) {
    throw new ValidationError(
      'Unsupported or invalid image file. Only JPEG, PNG, and WebP images are allowed.',
      {
        allowedMimeTypes: [...ALLOWED_MEDIA_MIME_TYPES],
      },
    );
  }

  const extension = MEDIA_MIME_TO_EXTENSION[mimeType];
  const checksumSha256 = createHash('sha256').update(input.buffer).digest('hex');
  const sanitizedFilename = sanitizeOriginalFilename(input.originalFilename, extension);

  return {
    mimeType,
    extension,
    fileSizeBytes: input.buffer.length,
    checksumSha256,
    sanitizedFilename,
  };
}

function assertSafeKeySegment(value: string, label: string): string {
  if (!SAFE_KEY_SEGMENT_PATTERN.test(value)) {
    throw new ValidationError(`Invalid ${label} for media storage key.`);
  }
  return value;
}

function assertAllowedExtension(extension: AllowedMediaExtension): AllowedMediaExtension {
  if (extension !== 'jpg' && extension !== 'png' && extension !== 'webp') {
    throw new ValidationError('Unsupported media file extension.');
  }
  return extension;
}

/**
 * Generates an immutable tenant-scoped object storage key:
 * `tenants/{businessId}/{mediaId}.{ext}`
 */
export function buildTenantMediaStorageKey(
  businessId: string,
  mediaId: string,
  extension: AllowedMediaExtension,
): string {
  const safeBusinessId = assertSafeKeySegment(businessId, 'businessId');
  const safeMediaId = assertSafeKeySegment(mediaId, 'mediaId');
  const safeExt = assertAllowedExtension(extension);
  return `tenants/${safeBusinessId}/${safeMediaId}.${safeExt}`;
}

/**
 * Generates an immutable personal user-avatar object storage key:
 * `users/{userId}/{mediaId}.{ext}`
 */
export function buildUserAvatarStorageKey(
  userId: string,
  mediaId: string,
  extension: AllowedMediaExtension,
): string {
  const safeUserId = assertSafeKeySegment(userId, 'userId');
  const safeMediaId = assertSafeKeySegment(mediaId, 'mediaId');
  const safeExt = assertAllowedExtension(extension);
  return `users/${safeUserId}/${safeMediaId}.${safeExt}`;
}
