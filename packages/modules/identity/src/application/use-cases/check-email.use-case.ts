import type { IUserRepository } from '../ports/user-repository.port.js';

export interface CheckEmailCommand {
  email: string;
}

export interface CheckEmailResult {
  exists: boolean;
}

/**
 * Identifier-First Check Email Use Case.
 * Determines whether an email already belongs to a registered user.
 */
export class CheckEmailUseCase {
  constructor(private readonly userRepository: IUserRepository) {}

  async execute(command: CheckEmailCommand): Promise<CheckEmailResult> {
    const user = await this.userRepository.findByEmail(command.email.trim().toLowerCase());
    return {
      exists: user !== null,
    };
  }
}
