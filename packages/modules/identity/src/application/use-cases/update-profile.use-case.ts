import { ResourceNotFoundError } from '@salon/shared';
import type { UserEntity } from '../../domain/entities/user.entity.js';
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
  constructor(private readonly userRepository: IUserRepository) {}

  async execute(command: UpdateProfileCommand): Promise<UserEntity> {
    const existing = await this.userRepository.findById(command.userId);
    if (!existing) {
      throw new ResourceNotFoundError('User account not found');
    }

    return await this.userRepository.updateProfile(command.userId, {
      ...(command.firstName !== undefined ? { firstName: command.firstName } : {}),
      ...(command.lastName !== undefined ? { lastName: command.lastName } : {}),
      ...(command.phone !== undefined ? { primaryPhone: command.phone } : {}),
      ...(command.avatarUrl !== undefined ? { avatarUrl: command.avatarUrl } : {}),
    });
  }
}
