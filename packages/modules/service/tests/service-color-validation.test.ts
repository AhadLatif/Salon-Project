import { describe, expect, it } from 'vitest';
import { createServiceSchema } from '../src/api/dtos/create-service.schema.js';
import { updateServiceSchema } from '../src/api/dtos/update-service.schema.js';
import { assertValidService } from '../src/domain/policies/service.policy.js';

describe('Service Color Validation & Policy', () => {
  const baseServiceData = {
    businessId: '01a1b023-08ca-77ff-a312-c76fe90bb38b',
    categoryId: '01a1b023-08ca-77ff-a312-c76fe90bb38c',
    name: 'Balayage & Blowout',
    defaultPrice: '85.00',
    defaultDurationMinutes: 90,
    bufferBeforeMinutes: 0,
    bufferAfterMinutes: 15,
    isBookable: true,
  };

  it('accepts valid hex colors in createServiceSchema', () => {
    const parsed = createServiceSchema.parse({
      ...baseServiceData,
      color: '#FF5733',
    });
    expect(parsed.color).toBe('#FF5733');
  });

  it('accepts valid service token colors (service-1 through service-9) in createServiceSchema', () => {
    for (let i = 1; i <= 9; i++) {
      const parsed = createServiceSchema.parse({
        ...baseServiceData,
        color: `service-${i}`,
      });
      expect(parsed.color).toBe(`service-${i}`);
    }
  });

  it('rejects invalid color strings in createServiceSchema', () => {
    expect(() =>
      createServiceSchema.parse({
        ...baseServiceData,
        color: 'invalid-red',
      }),
    ).toThrow();

    expect(() =>
      createServiceSchema.parse({
        ...baseServiceData,
        color: 'service-10',
      }),
    ).toThrow();
  });

  it('accepts valid service token colors in updateServiceSchema', () => {
    const parsed = updateServiceSchema.parse({
      color: 'service-3',
    });
    expect(parsed.color).toBe('service-3');
  });

  it('validates color tokens via assertValidService policy', () => {
    expect(() =>
      assertValidService({
        id: '01a1b023-08ca-77ff-a312-c76fe90bb38a',
        ...baseServiceData,
        description: null,
        color: 'service-4',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    ).not.toThrow();

    expect(() =>
      assertValidService({
        id: '01a1b023-08ca-77ff-a312-c76fe90bb38a',
        ...baseServiceData,
        description: null,
        color: 'service-99',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    ).toThrow();
  });
});
