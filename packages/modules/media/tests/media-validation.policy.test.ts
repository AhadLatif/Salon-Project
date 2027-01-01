import { ValidationError } from '@salon/shared';
import { describe, expect, it } from 'vitest';
import {
  buildTenantMediaStorageKey,
  buildUserAvatarStorageKey,
  detectImageMimeFromMagicBytes,
  sanitizeOriginalFilename,
  validateImageUpload,
} from '../src/domain/policies/media-validation.policy.js';

const VALID_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const VALID_WEBP = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);

describe('media-validation.policy', () => {
  describe('detectImageMimeFromMagicBytes', () => {
    it('detects JPEG, PNG, and WebP from real binary signatures', () => {
      expect(detectImageMimeFromMagicBytes(VALID_JPEG)).toBe('image/jpeg');
      expect(detectImageMimeFromMagicBytes(VALID_PNG)).toBe('image/png');
      expect(detectImageMimeFromMagicBytes(VALID_WEBP)).toBe('image/webp');
    });

    it('rejects SVG, HTML, RIFF non-WebP, empty, and truncated buffers', () => {
      expect(
        detectImageMimeFromMagicBytes(Buffer.from('<svg><script>alert(1)</script></svg>')),
      ).toBe(null);
      expect(detectImageMimeFromMagicBytes(Buffer.from('<html><body>xss</body></html>'))).toBe(
        null,
      );
      expect(detectImageMimeFromMagicBytes(Buffer.from('RIFF\x24\x00\x00\x00WAVEfmt '))).toBe(null);
      expect(detectImageMimeFromMagicBytes(Buffer.alloc(0))).toBe(null);
      expect(detectImageMimeFromMagicBytes(Buffer.from([0x89, 0x50, 0x4e]))).toBe(null);
    });
  });

  describe('sanitizeOriginalFilename', () => {
    it('strips path traversal, separators, and control characters', () => {
      expect(sanitizeOriginalFilename('../../etc/passwd\u0000.png', 'png')).toBe('passwd.png');
      expect(sanitizeOriginalFilename('C:\\Users\\salon\\hero\r\nimage.jpg', 'jpg')).toBe(
        'heroimage.jpg',
      );
      expect(sanitizeOriginalFilename('...hidden-name.webp', 'webp')).toBe('hidden-name.webp');
    });

    it('falls back when filename is empty or stripped to nothing and bounds length to 255', () => {
      expect(sanitizeOriginalFilename(undefined, 'png')).toBe('upload.png');
      expect(sanitizeOriginalFilename('///...', 'jpg')).toBe('upload.jpg');
      const longName = `${'a'.repeat(300)}.png`;
      expect(sanitizeOriginalFilename(longName, 'png')).toHaveLength(255);
    });
  });

  describe('validateImageUpload', () => {
    it('validates real images and returns deterministic SHA-256 checksum', () => {
      const first = validateImageUpload({
        buffer: VALID_PNG,
        maxFileSizeBytes: 5 * 1024 * 1024,
        originalFilename: 'salon-logo.png',
      });
      const second = validateImageUpload({
        buffer: Buffer.from(VALID_PNG),
        maxFileSizeBytes: 5 * 1024 * 1024,
        originalFilename: 'salon-logo.png',
      });

      expect(first.mimeType).toBe('image/png');
      expect(first.extension).toBe('png');
      expect(first.fileSizeBytes).toBe(VALID_PNG.length);
      expect(first.sanitizedFilename).toBe('salon-logo.png');
      expect(first.checksumSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(first.checksumSha256).toBe(second.checksumSha256);
    });

    it('rejects spoofed HTML/SVG renamed to .jpg', () => {
      expect(() =>
        validateImageUpload({
          buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
          maxFileSizeBytes: 5 * 1024 * 1024,
          originalFilename: 'logo.jpg',
        }),
      ).toThrow(ValidationError);

      expect(() =>
        validateImageUpload({
          buffer: Buffer.from('<!doctype html><script>alert(1)</script>'),
          maxFileSizeBytes: 5 * 1024 * 1024,
          originalFilename: 'photo.jpg',
        }),
      ).toThrow(ValidationError);
    });

    it('rejects empty and oversized buffers', () => {
      expect(() =>
        validateImageUpload({
          buffer: Buffer.alloc(0),
          maxFileSizeBytes: 1024,
          originalFilename: 'empty.jpg',
        }),
      ).toThrow(ValidationError);

      expect(() =>
        validateImageUpload({
          buffer: Buffer.concat([VALID_JPEG, Buffer.alloc(50)]),
          maxFileSizeBytes: 20,
          originalFilename: 'too-big.jpg',
        }),
      ).toThrow(ValidationError);
    });
  });

  describe('storage key builders', () => {
    it('builds canonical immutable tenant and user avatar storage keys', () => {
      expect(
        buildTenantMediaStorageKey(
          '11111111-1111-4111-8111-111111111111',
          '22222222-2222-4222-8222-222222222222',
          'webp',
        ),
      ).toBe(
        'tenants/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.webp',
      );

      expect(
        buildUserAvatarStorageKey(
          '33333333-3333-4333-8333-333333333333',
          '44444444-4444-4444-8444-444444444444',
          'png',
        ),
      ).toBe('users/33333333-3333-4333-8333-333333333333/44444444-4444-4444-8444-444444444444.png');
    });

    it('rejects path traversal segments in tenant or user IDs', () => {
      expect(() => buildTenantMediaStorageKey('../other-tenant', 'media-1', 'jpg')).toThrow(
        ValidationError,
      );
      expect(() => buildUserAvatarStorageKey('user-1', '../../secret', 'png')).toThrow(
        ValidationError,
      );
    });
  });
});
