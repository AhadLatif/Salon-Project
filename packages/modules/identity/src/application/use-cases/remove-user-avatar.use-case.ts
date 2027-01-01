import { ResourceNotFoundError } from '@salon/shared';
import type { UserEntity } from '../../domain/entities/user.entity.js';
import { extractManagedUserAvatarMediaId } from '../../domain/policies/user-avatar.policy.js';
import type { IUserAvatarMediaPort } from '../ports/user-avatar-media.port.js';
import type { IUserRepository } from '../ports/user-repository.port.js';

export interface RemoveUserAvatarCommand {
  userId: string;
}

/**
 * Clears the authenticated user's profile avatar and attempts a best-effort deletion
 * of the previously referenced platform-managed personal media asset.
 */
export class RemoveUserAvatarUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly avatarMediaPort: IUserAvatarMediaPort,
  ) {}

  async execute(command: RemoveUserAvatarCommand): Promise<UserEntity> {
    const existing = await this.userRepository.findById(command.userId);
    if (!existing) {
      throw new ResourceNotFoundError('User account not found');
    }

    const previousMediaId = extractManagedUserAvatarMediaId(existing.avatarUrl, command.userId);

    const updatedUser = await this.userRepository.updateProfile(command.userId, {
      avatarUrl: null,
    });

    if (previousMediaId) {
      await this.avatarMediaPort
        .deletePersonalImage(command.userId, previousMediaId)
        .catch(() => {});
    }

    return updatedUser;
  }
}
