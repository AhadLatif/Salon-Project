import { ResourceNotFoundError } from '@salon/shared';
import type { UserEntity } from '../../domain/entities/user.entity.js';
import { extractManagedUserAvatarMediaId } from '../../domain/policies/user-avatar.policy.js';
import type { IUserAvatarMediaPort } from '../ports/user-avatar-media.port.js';
import type { IUserRepository } from '../ports/user-repository.port.js';

export interface UpdateProfileCommand {
  userId: string;
  firstName?: string | undefined;
  lastName?: string | undefined;
  phone?: string | null | undefined;
  avatarUrl?: string | null | undefined;
}

/**
 * Updates personal profile fields for the authenticated user (name, phone, avatar).
 * Email changes are excluded here because changing primary contact info requires
 * email OTP verification.
 */
export class UpdateProfileUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly avatarMediaPort?: IUserAvatarMediaPort | undefined,
  ) {}

  async execute(command: UpdateProfileCommand): Promise<UserEntity> {
    const existing = await this.userRepository.findById(command.userId);
    if (!existing) {
      throw new ResourceNotFoundError('User account not found');
    }

    const updated = await this.userRepository.updateProfile(command.userId, {
      ...(command.firstName !== undefined ? { firstName: command.firstName } : {}),
      ...(command.lastName !== undefined ? { lastName: command.lastName } : {}),
      ...(command.phone !== undefined ? { primaryPhone: command.phone } : {}),
      ...(command.avatarUrl !== undefined ? { avatarUrl: command.avatarUrl } : {}),
    });

    if (command.avatarUrl === null && this.avatarMediaPort) {
      const previousMediaId = extractManagedUserAvatarMediaId(existing.avatarUrl, command.userId);
      if (previousMediaId) {
        await this.avatarMediaPort
          .deletePersonalImage(command.userId, previousMediaId)
          .catch(() => {
            // Best-effort cleanup after DB clear; never fail a committed profile update.
          });
      }
    }

    return updated;
  }
}
