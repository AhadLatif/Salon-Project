export const sections = [
  { name: 'Studios' },
  { name: 'Hair & beauty' },
  { name: 'Wellness' },
] as const;

export type Section = (typeof sections)[number]['name'];
export type Studio = {
  slug: string;
  name: string;
  description: string;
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
    description:
      'A SoHo studio focused on polished blowouts, dimensional colour, and hair repair treatments.',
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
    description:
      'A Grand Street studio pairing beauty treatments such as lash lifts and facials with a quieter massage offering.',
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
    description:
      'A West Village nail studio for classic pedicures, neat gel manicures, and detailed nail art.',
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
    description:
      'A Mercer Street barbershop with classic scissor cuts, fades, and traditional hot towel shaves.',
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
    description:
      'A Tribeca spa focused on slowing down, with Swedish massage, body treatments, and spa rituals.',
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
    description:
      'A Chelsea makeup studio for weddings, evening events, and lighter everyday looks.',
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
    description:
      'A SoHo hair studio specialising in colour, with cuts and braided styles alongside its colour services.',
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
    description: 'A Chelsea studio for skin consultations, facials, and brow shaping.',
    name: 'Forma Beauty',
    area: 'Chelsea',
    category: 'Wellness',
    image: '/girl-portrait-4.jpg',
    treatment: '/girl-portrait-1.jpg',
    startingPrice: '55',
    services: ['Skin Consultation', 'Facial', 'Brow Shaping'],
  },
  {
    slug: 'juniper-hair-house',
    name: 'Juniper Hair House',
    area: 'Flatiron',
    category: 'Hair & beauty',
    image: '/discovery/styling.webp',
    treatment: '/discovery/bob.webp',
    startingPrice: '48',
    services: ['Haircut and Finish', 'Soft Highlights', 'Fringe Trim'],
    description:
      'A Flatiron studio for low-maintenance cuts and soft colour, with fringe trims between full appointments.',
  },
  {
    slug: 'olive-brow-studio',
    name: 'Olive Brow Studio',
    area: 'Nolita',
    category: 'Wellness',
    image: '/discovery/brows.webp',
    treatment: '/salon-facial.webp',
    startingPrice: '28',
    services: ['Brow Threading', 'Brow Tint', 'Lash Lift'],
    description: 'A Nolita brow studio offering threading, tinting, and lash lifts.',
  },
  {
    slug: 'quiet-hour-massage',
    name: 'Quiet Hour Massage',
    area: 'Brooklyn Heights',
    category: 'Wellness',
    image: '/discovery/wellness.webp',
    treatment: '/discovery/spa.webp',
    startingPrice: '70',
    services: ['Sports Massage', 'Restorative Massage', 'Back and Shoulder Massage'],
    description:
      'A Brooklyn Heights studio for focused massage, from shorter recovery sessions to a longer reset.',
  },
  {
    slug: 'paper-petal-nails',
    name: 'Paper Petal Nails',
    area: 'East Village',
    category: 'Hair & beauty',
    image: '/discovery/nails.webp',
    treatment: '/discovery/polish.webp',
    startingPrice: '32',
    services: ['Express Manicure', 'Gel Removal', 'Minimal Nail Art'],
    description:
      'An East Village nail studio for simple manicures, gel removal, and small nail-art details.',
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
