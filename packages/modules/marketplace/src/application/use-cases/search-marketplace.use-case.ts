import type {
  IMarketplaceQueryService,
  SearchItemDto,
  SearchMarketplaceQuery,
} from '../ports/marketplace-query.port.js';

/**
 * Use case: Public marketplace discovery search.
 *
 * Coordinates querying published businesses and branches across text keywords,
 * geographical bounding radius, and city filters.
 */
export class SearchMarketplaceUseCase {
  constructor(private readonly queryService: IMarketplaceQueryService) {}

  async execute(
    params: SearchMarketplaceQuery,
  ): Promise<{ items: SearchItemDto[]; total: number }> {
    return this.queryService.search(params);
  }
}
