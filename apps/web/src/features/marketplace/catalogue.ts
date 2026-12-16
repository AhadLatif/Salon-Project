export const sections = [
  { name: 'Studios' },
  { name: 'Hair & beauty' },
  { name: 'Wellness' },
] as const;

export type Section = (typeof sections)[number]['name'];
export type Studio = {
  slug: string;
  name: string;
  area: string;
  category: Exclude<Section, 'Studios'>;
  image: string;
  treatment: string;
  startingPrice: string;
  services: string[];
};

export const previewStudios: Studio[] = [
  {
    slug: 'luxe-hair-beauty',
    name: 'Luxe Hair & Beauty Studio',
    area: 'Soho',
    category: 'Hair & beauty',
    image: '/discovery/loft.webp',
    treatment: '/salon-hair.webp',
    startingPrice: '45',
    services: ['Signature Blowout', 'Full Balayage', 'Olaplex Treatment'],
  },
  {
    slug: 'aura-glow',
    name: 'Aura Glow Aesthetic Spa',
    area: 'Grand Street',
    category: 'Wellness',
    image: '/salon-facial.webp',
    treatment: '/discovery/brows.webp',
    startingPrice: '60',
    services: ['Lash Lift & Tint', 'HydraFacial Glow', 'Deep Tissue Massage'],
  },
  {
    slug: 'blush-nail-atelier',
    name: 'Blush Nail Atelier',
    area: 'West Village',
    category: 'Hair & beauty',
    image: '/discovery/polish.webp',
    treatment: '/discovery/nails.webp',
    startingPrice: '30',
    services: ['Gel Manicure', 'Nail Art', 'Pedicure'],
  },
  {
    slug: 'artisan-barber-club',
    name: 'The Artisan Barber Club',
    area: 'Mercer St',
    category: 'Hair & beauty',
    image: '/salon-barber.webp',
    treatment: '/discovery/beard.webp',
    startingPrice: '35',
    services: ['Hot Towel Beard Shave', 'Classic Scissor Cut', 'Fade & Style'],
  },
  {
    slug: 'stillwater-spa',
    name: 'Stillwater Spa',
    area: 'Tribeca',
    category: 'Wellness',
    image: '/discovery/spa.webp',
    treatment: '/salon-auth-hero.jpg',
    startingPrice: '80',
    services: ['Spa Ritual', 'Swedish Massage', 'Body Treatment'],
  },
  {
    slug: 'lumiere-makeup',
    name: 'Lumière Makeup Studio',
    area: 'Chelsea',
    category: 'Hair & beauty',
    image: '/discovery/bridal.webp',
    treatment: '/salon-beauty.webp',
    startingPrice: '65',
    services: ['Bridal Makeup', 'Natural Makeup', 'Evening Glam'],
  },
  {
    slug: 'the-colour-room',
    name: 'The Colour Room',
    area: 'Soho',
    category: 'Hair & beauty',
    image: '/discovery/bob.webp',
    treatment: '/discovery/braid.webp',
    startingPrice: '50',
    services: ['Braided Updo', 'Haircut', 'Hair Colour'],
  },
  {
    slug: 'forma-beauty',
    name: 'Forma Beauty',
    area: 'Chelsea',
    category: 'Wellness',
    image: '/girl-portrait-4.jpg',
    treatment: '/girl-portrait-1.jpg',
    startingPrice: '55',
    services: ['Skin Consultation', 'Facial', 'Brow Shaping'],
  },
];

export const emptyFilters = { area: '', service: '', budget: '' };
export type Filters = typeof emptyFilters;
export function filterStudios(studios: Studio[], section: Section, filters: Filters) {
  const terms = filters.service.toLowerCase().trim().split(/\s+/);
  return studios.filter((studio) => {
    const text = [studio.name, studio.area, ...studio.services].join(' ').toLowerCase();
    return (
      (section === 'Studios' || studio.category === section) &&
      (!filters.area || studio.area === filters.area) &&
      (!filters.budget || Number(studio.startingPrice) <= Number(filters.budget)) &&
      terms.every((term) => text.includes(term))
    );
  });
}

export function getStudio(slug: string) {
  return previewStudios.find((studio) => studio.slug === slug);
}
