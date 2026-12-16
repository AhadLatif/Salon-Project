import { describe, expect, it } from 'vitest';
import { emptyFilters, filterStudios, previewStudios } from './catalogue';
import { formatPkr } from './marketplace-locale';

describe('Lahore preview catalogue', () => {
  it('uses real Lahore areas and derives studio starting prices from the service menu', () => {
    expect(new Set(previewStudios.map((studio) => studio.city))).toEqual(new Set(['Lahore']));
    expect(previewStudios.map((studio) => studio.area)).toEqual(
      expect.arrayContaining(['Walton', 'Johar Town', 'Gulberg III']),
    );
    for (const { startingPrice, menu, services } of previewStudios) {
      expect(startingPrice).toBe(Math.min(...menu.map((service) => service.price)));
      expect(services).toEqual(menu.map((service) => service.name));
      expect(menu.every((service) => service.specialist && service.price > 0)).toBe(true);
    }
  });

  it('filters by neighbourhood and the matching service’s price', () => {
    const result = filterStudios(previewStudios, 'Studios', {
      ...emptyFilters,
      area: 'Walton',
      service: 'Barber',
      budget: '1000',
    });
    expect(result.map((studio) => studio.area)).toEqual(['Walton']);
    expect(filterStudios(previewStudios, 'Studios', {
      area: 'Walton',
      service: 'Haircut',
      budget: '1000',
    })).toEqual([]);
    expect(formatPkr(3500)).toMatch(/^PKR\s3,500$/);
  });
});
