import { describe, expect, it } from 'vitest';
import { parseSocialLinks } from '../src/infrastructure/services/marketplace-query.service.js';

describe('Marketplace Phase 3 Architecture Guards (M-11 / DECISION-008)', () => {
  describe('parseSocialLinks runtime JSONB narrowing', () => {
    it('returns null for null, undefined, primitives, and arrays', () => {
      expect(parseSocialLinks(null)).toBeNull();
      expect(parseSocialLinks(undefined)).toBeNull();
      expect(parseSocialLinks('https://instagram.com')).toBeNull();
      expect(parseSocialLinks(42)).toBeNull();
      expect(parseSocialLinks(['https://instagram.com'])).toBeNull();
    });

    it('keeps only string-valued entries from object payloads without unsafe casts', () => {
      expect(
        parseSocialLinks({
          instagram: 'https://instagram.com/luxe',
          website: 'https://luxe.example',
          invalidNumber: 123,
          invalidNested: { url: 'nope' },
        }),
      ).toEqual({
        instagram: 'https://instagram.com/luxe',
        website: 'https://luxe.example',
      });
    });
  });
});
