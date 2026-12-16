import type { sections } from './marketplace-settings';

export type Section = (typeof sections)[number]['name'];
export type Studio = {
  slug: string;
  name: string;
  description: string;
  area: string;
  category: Exclude<Section, 'Studios'>;
  image: string;
  treatment: string;
  city: string;
  menu: StudioService[];
  products: StudioProduct[];
  startingPrice: number;
  services: string[];
};

type StudioProductPrice = { name: string; price: number };
export type StudioProduct = StudioProductPrice;
export type StudioService = StudioProductPrice & { specialist: string };
