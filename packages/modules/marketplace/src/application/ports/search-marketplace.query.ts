export interface MarketplaceViewport {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface SearchMarketplaceQuery {
  viewport?: MarketplaceViewport | undefined;
  lat?: number | undefined;
  lng?: number | undefined;
  radius: number;
  q?: string | undefined;
  city?: string | undefined;
  sort?: 'distance' | 'newest' | undefined;
  page: number;
  limit: number;
}
