import { ConflictError, ResourceNotFoundError } from '@salon/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IStaffOnboardingPort } from '../src/application/ports/staff-onboarding.port.js';
import type { IStaffRepository } from '../src/application/ports/staff-repository.port.js';
import { ResendStaffInvitationUseCase } from '../src/application/use-cases/resend-staff-invitation.use-case.js';
import { RevokeStaffInvitationUseCase } from '../src/application/use-cases/revoke-staff-invitation.use-case.js';
import { UpdateStaffMemberUseCase } from '../src/application/use-cases/update-staff-member.use-case.js';

describe('Staff Lifecycle Security Guards', () => {
  const businessId = '11111111-1111-1111-1111-111111111111';
  const staffMemberId = '22222222-2222-2222-2222-222222222222';
  const businessMemberId = '33333333-3333-3333-3333-333333333333';

  let mockStaffRepository: Partial<IStaffRepository>;
  let mockStaffOnboardingPort: Partial<IStaffOnboardingPort>;

  beforeEach(() => {
    mockStaffRepository = {
      findById: vi.fn(),
      update: vi.fn(),
    };
    mockStaffOnboardingPort = {
      resendStaffInvitation: vi.fn(),
      revokePendingInvitation: vi.fn(),
      upgradeOrUpdateStaffAccess: vi.fn(),
      restoreStaffAccess: vi.fn(),
      getMembersAccessMetadata: vi.fn().mockResolvedValue(new Map()),
    };
  });

  describe('ResendStaffInvitationUseCase Security Invariants', () => {
    it('should throw ConflictError when attempting to resend invitation to an archived staff member', async () => {
      mockStaffRepository.findById = vi.fn().mockResolvedValue({
        id: staffMemberId,
        businessId,
        businessMemberId,
        displayName: 'Archived Stylist',
        status: 'inactive',
      });

      const useCase = new ResendStaffInvitationUseCase(
        mockStaffRepository as IStaffRepository,
        mockStaffOnboardingPort as IStaffOnboardingPort,
      );

      await expect(useCase.execute(businessId, staffMemberId)).rejects.toThrow(ConflictError);
      expect(mockStaffOnboardingPort.resendStaffInvitation).not.toHaveBeenCalled();
    });

    it('should throw ResourceNotFoundError when staff member does not exist', async () => {
      mockStaffRepository.findById = vi.fn().mockResolvedValue(null);

      const useCase = new ResendStaffInvitationUseCase(
        mockStaffRepository as IStaffRepository,
        mockStaffOnboardingPort as IStaffOnboardingPort,
      );

      await expect(useCase.execute(businessId, staffMemberId)).rejects.toThrow(
        ResourceNotFoundError,
      );
    });
  });

  describe('RevokeStaffInvitationUseCase Security Invariants', () => {
    it('should throw ConflictError when attempting to cancel invitation for an archived staff member', async () => {
      mockStaffRepository.findById = vi.fn().mockResolvedValue({
        id: staffMemberId,
        businessId,
        businessMemberId,
        displayName: 'Archived Stylist',
        status: 'inactive',
      });

      const useCase = new RevokeStaffInvitationUseCase(
        mockStaffRepository as IStaffRepository,
        mockStaffOnboardingPort as IStaffOnboardingPort,
      );

      await expect(useCase.execute(businessId, staffMemberId)).rejects.toThrow(ConflictError);
      expect(mockStaffOnboardingPort.revokePendingInvitation).not.toHaveBeenCalled();
    });
  });

  describe('UpdateStaffMemberUseCase Security Invariants', () => {
    it('should throw ConflictError when trying to update email on an archived staff member without reactivating', async () => {
      mockStaffRepository.findById = vi.fn().mockResolvedValue({
        id: staffMemberId,
        businessId,
        businessMemberId,
        displayName: 'Archived Stylist',
        status: 'inactive',
      });

      const useCase = new UpdateStaffMemberUseCase(
        mockStaffRepository as IStaffRepository,
        mockStaffOnboardingPort as IStaffOnboardingPort,
      );

      await expect(
        useCase.execute(businessId, staffMemberId, {
          email: 'newemail@example.com',
        }),
      ).rejects.toThrow(ConflictError);

      expect(mockStaffOnboardingPort.upgradeOrUpdateStaffAccess).not.toHaveBeenCalled();
    });

    it('should allow modifying email if status is explicitly set to active (reactivation flow)', async () => {
      mockStaffRepository.findById = vi.fn().mockResolvedValue({
        id: staffMemberId,
        businessId,
        businessMemberId,
        displayName: 'Archived Stylist',
        status: 'inactive',
      });

      mockStaffRepository.update = vi.fn().mockResolvedValue({
        id: staffMemberId,
        businessId,
        businessMemberId,
        displayName: 'Archived Stylist',
        status: 'active',
      });

      mockStaffOnboardingPort.upgradeOrUpdateStaffAccess = vi.fn().mockResolvedValue({
        userId: 'user-1',
        email: 'reactivated@example.com',
        roleId: 'role-1',
        roleName: 'Stylist',
        invitationStatus: 'invited',
      });

      const useCase = new UpdateStaffMemberUseCase(
        mockStaffRepository as IStaffRepository,
        mockStaffOnboardingPort as IStaffOnboardingPort,
      );

      const result = await useCase.execute(businessId, staffMemberId, {
        status: 'active',
        email: 'reactivated@example.com',
      });

      expect(result.status).toBe('active');
      expect(mockStaffOnboardingPort.restoreStaffAccess).toHaveBeenCalledWith(
        businessId,
        businessMemberId,
      );
    });
  });
});
