import { beforeEach, describe, expect, it, type Mocked, vi } from 'vitest';
import type { IRbacRepository } from '../src/application/ports/rbac-repository.port.js';
import type { IStaffBranchAccessValidator } from '../src/application/ports/staff-branch-access-validator.port.js';
import { BranchAccessService } from '../src/application/services/branch-access.service.js';

describe('BranchAccessService', () => {
  let rbacRepository: Mocked<IRbacRepository>;
  let staffBranchValidator: Mocked<IStaffBranchAccessValidator>;
  let service: BranchAccessService;

  beforeEach(() => {
    rbacRepository = {
      isOwner: vi.fn().mockResolvedValue(false),
    } as unknown as Mocked<IRbacRepository>;

    staffBranchValidator = {
      hasStaffBranchAssignment: vi.fn().mockResolvedValue(false),
      getAccessibleBranchIdsForMember: vi.fn().mockResolvedValue([]),
    };

    service = new BranchAccessService(rbacRepository, staffBranchValidator);
  });

  it('returns ALL for System Owner without querying staff branch assignments', async () => {
    rbacRepository.isOwner.mockResolvedValue(true);

    const allowed = await service.resolveAllowedBranchIds('biz-1', {
      memberId: 'member-owner',
      roleId: 'role-owner',
    });

    expect(allowed).toBe('ALL');
    expect(rbacRepository.isOwner).toHaveBeenCalledWith('role-owner', 'biz-1');
    expect(staffBranchValidator.getAccessibleBranchIdsForMember).not.toHaveBeenCalled();
  });

  it('delegates to staffBranchValidator.getAccessibleBranchIdsForMember for non-owner members', async () => {
    rbacRepository.isOwner.mockResolvedValue(false);
    staffBranchValidator.getAccessibleBranchIdsForMember.mockResolvedValue([
      'branch-2',
      'branch-1',
    ]);

    const allowed = await service.resolveAllowedBranchIds('biz-1', {
      memberId: 'member-staff',
      roleId: 'role-staff',
    });

    expect(allowed).toEqual(['branch-2', 'branch-1']);
    expect(staffBranchValidator.getAccessibleBranchIdsForMember).toHaveBeenCalledWith(
      'biz-1',
      'member-staff',
    );
  });
});
