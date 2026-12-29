import { ConflictError, ResourceNotFoundError } from '@salon/shared';
import type { NextFunction, Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRequireRoleManageIfRolePresentMiddleware } from '../src/api/middlewares/require-role-manage-if-role-present.middleware.js';
import type { IStaffOnboardingPort } from '../src/application/ports/staff-onboarding.port.js';
import type { IStaffRepository } from '../src/application/ports/staff-repository.port.js';
import { GetStaffMemberDetailsUseCase } from '../src/application/use-cases/get-staff-member-details.use-case.js';
import { GetStaffMembersUseCase } from '../src/application/use-cases/get-staff-members.use-case.js';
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

  describe('Staff role permissions and read-only profiles', () => {
    it.each([
      [{ displayName: 'Ahad Latif' }, false],
      [{ displayName: 'Ahad Latif', roleId: 'role-high-123' }, true],
    ])('requires roles.manage only for role-bearing profile updates (%j)', (body, requiresRole) => {
      const requireRolesManage = vi.fn();
      const middleware = createRequireRoleManageIfRolePresentMiddleware(requireRolesManage);
      const next = vi.fn();

      middleware({ body } as Request, {} as Response, next as NextFunction);

      expect(requireRolesManage).toHaveBeenCalledTimes(requiresRole ? 1 : 0);
      expect(next).toHaveBeenCalledTimes(requiresRole ? 0 : 1);
    });

    it('reads the public job title and access role without writing profile or assignments', async () => {
      mockStaffRepository.findAllByBusinessId = vi.fn().mockResolvedValue([
        {
          id: staffMemberId,
          businessId,
          businessMemberId,
          displayName: 'Ahad Latif',
          jobTitle: 'Owner',
          status: 'active',
        },
      ]);
      mockStaffRepository.findById = vi.fn().mockResolvedValue({
        id: staffMemberId,
        businessId,
        businessMemberId,
        displayName: 'Ahad Latif',
        jobTitle: 'Owner',
        status: 'active',
      });
      mockStaffRepository.getBranchAssignments = vi.fn().mockResolvedValue([]);
      mockStaffRepository.getServiceAssignments = vi.fn().mockResolvedValue([]);
      mockStaffRepository.getWorkSchedules = vi.fn().mockResolvedValue([]);
      mockStaffRepository.create = vi.fn();
      mockStaffRepository.assignToBranch = vi.fn();
      mockStaffRepository.assignService = vi.fn();
      mockStaffOnboardingPort.getOwnerStaffBootstrap = vi.fn();

      mockStaffOnboardingPort.getMembersAccessMetadata = vi.fn().mockResolvedValue(
        new Map([
          [
            businessMemberId,
            {
              email: 'ahadlatif2004@gmail.com',
              invitationStatus: 'active',
              roleId: 'role-high-id',
              roleName: 'High',
            },
          ],
        ]),
      );

      const listUseCase = new GetStaffMembersUseCase(
        mockStaffRepository as IStaffRepository,
        mockStaffOnboardingPort as IStaffOnboardingPort,
      );
      const listResult = await listUseCase.execute(businessId);
      expect(listResult[0]).toMatchObject({ jobTitle: 'Owner', access: { roleName: 'High' } });

      const detailsUseCase = new GetStaffMemberDetailsUseCase(
        mockStaffRepository as IStaffRepository,
        mockStaffOnboardingPort as IStaffOnboardingPort,
      );
      const detailResult = await detailsUseCase.execute(businessId, staffMemberId);
      expect(detailResult).toMatchObject({ jobTitle: 'Owner', access: { roleName: 'High' } });
      expect(mockStaffOnboardingPort.getOwnerStaffBootstrap).not.toHaveBeenCalled();
      expect(mockStaffRepository.create).not.toHaveBeenCalled();
      expect(mockStaffRepository.assignToBranch).not.toHaveBeenCalled();
      expect(mockStaffRepository.assignService).not.toHaveBeenCalled();
      expect(mockStaffRepository.update).not.toHaveBeenCalled();
    });
  });
});
