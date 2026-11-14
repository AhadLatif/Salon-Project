import type { CustomerFavoriteEntity } from '../../domain/entities/customer-favorite.entity.js';
import type { ICustomerFavoriteRepository } from '../ports/customer-repository.port.js';

/**
 * Loads all favorite salons and stylists saved by a marketplace user.
 * Feeds the client app's "Saved" tab for quick re-booking.
 */
export class GetUserFavoritesUseCase {
  constructor(private readonly customerFavoriteRepository: ICustomerFavoriteRepository) {}

  async execute(userId: string): Promise<CustomerFavoriteEntity[]> {
    return this.customerFavoriteRepository.findAllByUserId(userId);
  }
}
