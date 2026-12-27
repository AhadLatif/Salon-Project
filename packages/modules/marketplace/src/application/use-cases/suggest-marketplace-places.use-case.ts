import { ValidationError } from '@salon/shared';
import { marketplaceCities } from '../marketplace-cities.js';
import type { MarketplacePlaceLookup } from '../ports/marketplace-place-lookup.port.js';

export class SuggestMarketplacePlacesUseCase {
  constructor(private readonly placeLookup: MarketplacePlaceLookup) {}

  async startingCity(address: string, signal: AbortSignal) {
    const guess = await this.placeLookup.locateIpCity(address, signal);
    if (!guess) return null;
    const name = guess.city.toLowerCase();
    const market = marketplaceCities.find(
      ({ id, countryCode, aliases }) =>
        countryCode === guess.countryCode &&
        (id === name || aliases.some((alias) => alias === name)),
    );
    return market ? { id: market.id, name: market.name } : null;
  }

  async execute(
    { query, cityId }: { query: string; cityId?: string | undefined },
    signal: AbortSignal,
  ) {
    const normalizedCityId = cityId?.toLowerCase();
    const city = marketplaceCities.find(({ id }) => id === normalizedCityId);
    if (cityId && !city) throw new ValidationError('Choose a supported city.');

    const suggestions = await this.placeLookup.suggestPlaces(
      {
        query,
        countryCode: city?.countryCode ?? 'PK',
        ...(city && { proximity: city.center }),
      },
      signal,
    );
    return suggestions.flatMap(({ label, lat, lng, localities }) => {
      const names = localities.map((name) => name.toLowerCase());
      const matches = marketplaceCities.filter((market) =>
        names.some((name) => name === market.id || market.aliases.some((alias) => alias === name)),
      );
      const [market] = matches;
      if (!market || matches.length !== 1) return [];
      return [{ label, lat, lng, cityId: market.id, cityName: market.name }];
    });
  }
}
