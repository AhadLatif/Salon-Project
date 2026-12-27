export interface MarketplacePlace {
  label: string;
  lat: number;
  lng: number;
  localities: string[];
}

export interface MarketplacePlaceLookup {
  locateIpCity(
    address: string,
    signal: AbortSignal,
  ): Promise<{ city: string; countryCode: string } | null>;
  suggestPlaces(
    input: {
      query: string;
      countryCode: string;
      proximity?: { lat: number; lng: number };
    },
    signal: AbortSignal,
  ): Promise<MarketplacePlace[]>;
}
