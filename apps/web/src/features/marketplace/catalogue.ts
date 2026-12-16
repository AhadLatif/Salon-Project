import type { Section, Studio } from './catalogue-types';
import { studioListings } from './preview-studio-listings';

export type { Section, Studio, StudioProduct } from './catalogue-types';

export const previewStudios: Studio[] = studioListings.map((studio) => ({
  ...studio,
  startingPrice: Math.min(...studio.menu.map(({ price }) => price)),
  services: studio.menu.map(({ name }) => name),
}));

export const emptyFilters = { area: '', service: '', budget: '' };
export type Filters = typeof emptyFilters;
export function filterStudios(studios: Studio[], section: Section, filters: Filters) {
  const terms = filters.service.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const maxPrice = filters.budget ? Number(filters.budget) : Infinity;
  return studios.filter((studio) => {
    if (section !== 'Studios' && studio.category !== section) return false;
    if (filters.area && studio.area !== filters.area && studio.city !== filters.area) return false;
    return studio.menu.some(({ name, specialist, price }) => {
      const text = [studio.name, studio.area, studio.city, name, specialist].join(' ').toLowerCase();
      return price <= maxPrice && terms.every((term) => {
        if (term === 'nail') return /nail|manicure|pedicure/.test(text);
        if (term === 'barber') return /barber|beard|shave|fade/.test(text);
        return text.includes(term);
      });
    });
  });
}

export function getStudio(slug: string) {
  return previewStudios.find((studio) => studio.slug === slug);
}
