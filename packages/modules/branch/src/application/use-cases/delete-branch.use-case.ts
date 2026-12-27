import { ConflictError, ResourceNotFoundError } from '@salon/shared';
import type { IBranchAppointmentGuardPort } from '../ports/branch-appointment-guard.port.js';
import type { IBranchRepository } from '../ports/branch-repository.port.js';

export class DeleteBranchUseCase {
  constructor(
    private readonly branchRepository: IBranchRepository,
    private readonly appointmentGuard?: IBranchAppointmentGuardPort,
  ) {}

  async execute(businessId: string, branchId: string): Promise<void> {
    if (this.appointmentGuard) {
      const hasActiveAppointments = await this.appointmentGuard.hasActiveUpcomingAppointments(
        businessId,
        branchId,
      );
      if (hasActiveAppointments) {
        throw new ConflictError(
          'Cannot delete this location because it has active or upcoming appointments. Please cancel, complete, or reassign those appointments first.',
          'BRANCH_HAS_ACTIVE_APPOINTMENTS',
        );
      }
    }

    const deleted = await this.branchRepository.delete(businessId, branchId);

    if (!deleted) {
      throw new ResourceNotFoundError('Branch not found.');
    }
  }
}
