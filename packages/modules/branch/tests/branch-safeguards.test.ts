import { ConflictError, ResourceNotFoundError } from '@salon/shared';
import { describe, expect, it, vi } from 'vitest';
import { createBranchSchema } from '../src/api/dtos/create-branch.schema.js';
import { updateBranchSchema } from '../src/api/dtos/update-branch.schema.js';
import type { IBranchAppointmentGuardPort } from '../src/application/ports/branch-appointment-guard.port.js';
import type { IBranchRepository } from '../src/application/ports/branch-repository.port.js';
import { DeleteBranchUseCase } from '../src/application/use-cases/delete-branch.use-case.js';

describe('Branch Operational Safeguards (Tracks 7 & 8)', () => {
  const validOpeningHours = [
    { dayOfWeek: 1, isClosed: false, opensAt: '09:00', closesAt: '18:00' },
  ];

  describe('Track 8: IANA Timezone Schema Validation', () => {
    it('accepts valid IANA timezone identifiers and UTC on create and update', () => {
      const created = createBranchSchema.safeParse({
        name: 'Downtown Studio',
        timezone: 'America/New_York',
        currency: 'USD',
        addressLine1: '123 Main St',
        city: 'New York',
        countryCode: 'US',
        openingHours: validOpeningHours,
      });
      expect(created.success).toBe(true);

      const utcCreate = createBranchSchema.safeParse({
        name: 'Global Studio',
        timezone: 'UTC',
        currency: 'USD',
        addressLine1: '123 Main St',
        city: 'London',
        countryCode: 'GB',
        openingHours: validOpeningHours,
      });
      expect(utcCreate.success).toBe(true);

      const updated = updateBranchSchema.safeParse({
        timezone: 'Europe/London',
      });
      expect(updated.success).toBe(true);
    });

    it('rejects arbitrary non-IANA timezone strings on create and update', () => {
      const badCreate = createBranchSchema.safeParse({
        name: 'Broken Studio',
        timezone: 'Not/A_Real_Zone',
        currency: 'USD',
        addressLine1: '123 Main St',
        city: 'New York',
        countryCode: 'US',
        openingHours: validOpeningHours,
      });
      expect(badCreate.success).toBe(false);

      const badUpdate = updateBranchSchema.safeParse({
        timezone: 'GMT+99:99',
      });
      expect(badUpdate.success).toBe(false);
    });
  });

  describe('Track 7: DeleteBranchUseCase Active Appointment Guard', () => {
    const businessId = '11111111-1111-4111-8111-111111111111';
    const branchId = '22222222-2222-4222-8222-222222222222';

    it('rejects branch deletion with 409 BRANCH_HAS_ACTIVE_APPOINTMENTS when active upcoming appointments exist', async () => {
      const branchRepository = {
        delete: vi.fn(),
      } as unknown as IBranchRepository;
      const appointmentGuard: IBranchAppointmentGuardPort = {
        hasActiveUpcomingAppointments: vi.fn().mockResolvedValue(true),
      };

      const useCase = new DeleteBranchUseCase(branchRepository, appointmentGuard);

      await expect(useCase.execute(businessId, branchId)).rejects.toSatisfy((err: unknown) => {
        return err instanceof ConflictError && err.code === 'BRANCH_HAS_ACTIVE_APPOINTMENTS';
      });
      expect(branchRepository.delete).not.toHaveBeenCalled();
    });

    it('proceeds with soft-delete when no active upcoming appointments exist', async () => {
      const branchRepository = {
        delete: vi.fn().mockResolvedValue(true),
      } as unknown as IBranchRepository;
      const appointmentGuard: IBranchAppointmentGuardPort = {
        hasActiveUpcomingAppointments: vi.fn().mockResolvedValue(false),
      };

      const useCase = new DeleteBranchUseCase(branchRepository, appointmentGuard);
      await useCase.execute(businessId, branchId);

      expect(appointmentGuard.hasActiveUpcomingAppointments).toHaveBeenCalledWith(
        businessId,
        branchId,
      );
      expect(branchRepository.delete).toHaveBeenCalledWith(businessId, branchId);
    });

    it('throws ResourceNotFoundError when branch does not exist', async () => {
      const branchRepository = {
        delete: vi.fn().mockResolvedValue(false),
      } as unknown as IBranchRepository;
      const appointmentGuard: IBranchAppointmentGuardPort = {
        hasActiveUpcomingAppointments: vi.fn().mockResolvedValue(false),
      };

      const useCase = new DeleteBranchUseCase(branchRepository, appointmentGuard);

      await expect(useCase.execute(businessId, branchId)).rejects.toBeInstanceOf(
        ResourceNotFoundError,
      );
    });
  });
});
