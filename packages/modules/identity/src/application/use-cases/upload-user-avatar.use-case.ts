import { ResourceNotFoundError } from '@salon/shared';
import type { UserEntity } from '../../domain/entities/user.entity.js';
import { extractManagedUserAvatarMediaId } from '../../domain/policies/user-avatar.policy.js';
import type {
  IUserAvatarMediaPort,
  UploadedPersonalMedia,
} from '../ports/user-avatar-media.port.js';
import type { IUserRepository } from '../ports/user-repository.port.js';

export interface UploadUserAvatarCommand {
  userId: string;
  buffer: Buffer;
  originalFilename?: string | undefined;
}

export interface UploadUserAvatarResult {
  user: UserEntity;
  avatar: UploadedPersonalMedia;
}

/**
 * Uploads a personal profile avatar for the authenticated user and updates `users.avatar_url`.
 *
 * Compensating safety:
 * - If persisting `avatarUrl` fails after the media upload succeeded, attempts a best-effort
 *   delete of the newly uploaded asset so no orphan media row/object is leaked.
 * - After a successful replacement, attempts a best-effort delete of the user's previous
 *   platform-managed avatar asset without ever failing the upload on cleanup errors.
 */
export class UploadUserAvatarUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly avatarMediaPort: IUserAvatarMediaPort,
  ) {}

  async execute(command: UploadUserAvatarCommand): Promise<UploadUserAvatarResult> {
    const existing = await this.userRepository.findById(command.userId);
    if (!existing) {
      throw new ResourceNotFoundError('User account not found');
    }

    const previousMediaId = extractManagedUserAvatarMediaId(existing.avatarUrl, command.userId);

    const uploaded = await this.avatarMediaPort.uploadPersonalImage({
      userId: command.userId,
      buffer: command.buffer,
      originalFilename: command.originalFilename,
    });

    let updatedUser: UserEntity;
    try {
      updatedUser = await this.userRepository.updateProfile(command.userId, {
        avatarUrl: uploaded.url,
      });
    } catch (updateError) {
      await this.avatarMediaPort.deletePersonalImage(command.userId, uploaded.id).catch(() => {});
      throw updateError;
    }

    if (previousMediaId && previousMediaId !== uploaded.id) {
      await this.avatarMediaPort
        .deletePersonalImage(command.userId, previousMediaId)
        .catch(() => {});
    }

    return {
      user: updatedUser,
      avatar: uploaded,
    };
  }
}
