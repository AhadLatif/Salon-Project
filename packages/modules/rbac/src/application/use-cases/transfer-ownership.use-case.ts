import type { IRbacRepository, TransferOwnershipResult } from '../ports/rbac-repository.port.js';

export class TransferOwnershipUseCase {
  constructor(private readonly rbacRepository: IRbacRepository) {}

  async execute(
    businessId: string,
    currentOwnerUserId: string,
    newOwnerMemberId: string,
  ): Promise<TransferOwnershipResult> {
    return this.rbacRepository.transferOwnership(businessId, currentOwnerUserId, newOwnerMemberId);
  }
}
