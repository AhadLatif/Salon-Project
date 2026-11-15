import { UnauthorizedError } from '@salon/shared';
import type { UserEntity } from '../../domain/entities/user.entity.js';
import type { IUserRepository } from '../ports/user-repository.port.js';

export interface GetCurrentUserQuery {
  /** The `userId` claim of an access token that the auth middleware has ALREADY verified. */
  userId: string;
}

/**
 * Loads the active user profile for `GET /auth/me`.
 * Queries the database directly instead of echoing JWT claims so clients immediately
 * reflect name, phone, or avatar updates without waiting for token expiry.
 */
export class GetCurrentUserUseCase {
  constructor(private readonly userRepository: IUserRepository) {}

  async execute(query: GetCurrentUserQuery): Promise<UserEntity> {
    const user = await this.userRepository.findById(query.userId);
    if (!user) {
      throw new UnauthorizedError('Authentication required');
    }
    return user;
  }
}
