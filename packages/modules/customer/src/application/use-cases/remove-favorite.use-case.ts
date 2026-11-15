import { ResourceNotFoundError } from '@salon/shared';
import type { ICustomerFavoriteRepository } from '../ports/customer-repository.port.js';

/**
 * Removes a business or staff member from the user's saved favorites.
 * Scoped by the user's ID to prevent deleting another user's saved bookmarks.
 */
export class RemoveFavoriteUseCase {
  constructor(private readonly customerFavoriteRepository: ICustomerFavoriteRepository) {}

  async execute(favoriteId: string, userId: string): Promise<boolean> {
    const deleted = await this.customerFavoriteRepository.delete(favoriteId, userId);
    if (!deleted) {
      throw new ResourceNotFoundError('Favorite record not found');
    }

    return true;
  }
}
