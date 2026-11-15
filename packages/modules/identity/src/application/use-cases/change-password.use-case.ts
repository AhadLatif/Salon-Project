import { ResourceNotFoundError, UnauthorizedError } from '@salon/shared';
import type { IPasswordService } from '../ports/password-service.port.js';
import type { ISessionRepository } from '../ports/session-repository.port.js';
import type { IUserRepository } from '../ports/user-repository.port.js';

export interface ChangePasswordCommand {
  userId: string;
  currentPassword: string;
  newPassword: string;
}

/**
 * Changes a user's password after verifying their current credentials.
 * Re-hashes the new password with argon2 and revokes other active device sessions
 * to protect against credential stuffing or compromised devices.
 */
export class ChangePasswordUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordService: IPasswordService,
    private readonly sessionRepository?: ISessionRepository,
  ) {}

  async execute(command: ChangePasswordCommand): Promise<void> {
    const user = await this.userRepository.findById(command.userId);
    if (!user) {
      throw new ResourceNotFoundError('User account not found');
    }

    const currentHash = await this.userRepository.findUserPassword(command.userId);
    if (!currentHash) {
      throw new Error(`Password credentials not initialized for user ${command.userId}`);
    }

    const isMatch = await this.passwordService.compare(command.currentPassword, currentHash);
    if (!isMatch) {
      throw new UnauthorizedError('Current password is incorrect');
    }

    const newHash = await this.passwordService.hash(command.newPassword);
    await this.userRepository.updatePassword(command.userId, newHash);

    // Revoke all existing sessions so compromised devices are immediately logged out
    if (this.sessionRepository) {
      await this.sessionRepository.revokeAllForUser(command.userId, 'logout_all');
    }
  }
}
