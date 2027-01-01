import { ForbiddenError, ResourceNotFoundError } from '@salon/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IBranchAccessFilterPort } from '../src/application/ports/branch-access-filter.port.js';
import type { IBranchRepository } from '../src/application/ports/branch-repository.port.js';
import { GetBranchByIdUseCase } from '../src/application/use-cases/get-branch-by-id.use-case.js';
import { GetBusinessBranchesUseCase } from '../src/application/use-cases/get-business-branches.use-case.js';
import type { BranchEntity } from '../src/domain/entities/branch.entity.js';

function makeBranch(id: string, name: string, isMain = false): BranchEntity {
  const now = new Date('2026-11-06T00:00:00.000Z');
  return {
    id,
    businessId: 'biz-1',
    name,
    slug: name.toLowerCase().replace(/\s+/g, '-'),
    description: null,
    phoneNumber: '+12025550101',
    isPhoneVerified: false,
    email: null,
    addressLine1: '100 Main St',
    addressLine2: null,
    city: 'New York',
    stateProvince: 'NY',
    postalCode: '10001',
    countryCode: 'US',
    latitude: null,
    longitude: null,
    timezone: 'America/New_York',
    currency: 'USD',
    isMain,
    status: 'active',
    createdAt: now,
    updatedAt: now,
    openingHours: [],
  };
}

describe('Branch Access Scoping Use Cases (Multi-Branch Staff Isolation)', () => {
  const branches = [
    makeBranch('branch-1', 'Branch 1 Main', true),
    makeBranch('branch-2', 'Branch 2 Downtown'),
    makeBranch('branch-3', 'Branch 3 Uptown'),
    makeBranch('branch-4', 'Branch 4 Westside'),
  ];

  let branchRepository: IBranchRepository;
  let branchAccessFilter: IBranchAccessFilterPort;
  let getBusinessBranchesUseCase: GetBusinessBranchesUseCase;
  let getBranchByIdUseCase: GetBranchByIdUseCase;

  beforeEach(() => {
    branchRepository = {
      create: vi.fn(),
      update: vi.fn(),
      replaceOpeningHours: vi.fn(),
      findById: vi.fn(async (_bizId, branchId) => branches.find((b) => b.id === branchId) ?? null),
      findAllByBusinessId: vi.fn(async () => branches),
      delete: vi.fn(),
      isBranchInBusiness: vi.fn(),
      listBranchMedia: vi.fn(),
      countBranchMedia: vi.fn(),
      attachBranchMedia: vi.fn(),
      reorderBranchMedia: vi.fn(),
      detachBranchMedia: vi.fn(),
    };

    branchAccessFilter = {
      resolveAllowedBranchIds: vi.fn(async () => 'ALL'),
    };

    getBusinessBranchesUseCase = new GetBusinessBranchesUseCase(
      branchRepository,
      branchAccessFilter,
    );
    getBranchByIdUseCase = new GetBranchByIdUseCase(branchRepository, branchAccessFilter);
  });

  describe('GetBusinessBranchesUseCase', () => {
    it('returns all business branches when viewer has ALL visibility (e.g. System Owner)', async () => {
      vi.mocked(branchAccessFilter.resolveAllowedBranchIds).mockResolvedValue('ALL');

      const result = await getBusinessBranchesUseCase.execute('biz-1', {
        memberId: 'owner-member-1',
        roleId: 'owner-role-1',
      });

      expect(result.map((b) => b.id)).toEqual(['branch-1', 'branch-2', 'branch-3', 'branch-4']);
    });

    it('filters to only assigned branches and places the staff primary branch first', async () => {
      // Kalbe works at Branch 2 (secondary) and Branch 3 (primary), not Branch 1 or Branch 4
      vi.mocked(branchAccessFilter.resolveAllowedBranchIds).mockResolvedValue([
        'branch-3',
        'branch-2',
      ]);

      const result = await getBusinessBranchesUseCase.execute('biz-1', {
        memberId: 'staff-member-kalbe',
        roleId: 'receptionist-role',
      });

      expect(result.map((b) => b.id)).toEqual(['branch-3', 'branch-2']);
      expect(result[0]?.name).toBe('Branch 3 Uptown');
    });

    it('returns an empty list when a non-owner member has zero accessible branches', async () => {
      vi.mocked(branchAccessFilter.resolveAllowedBranchIds).mockResolvedValue([]);

      const result = await getBusinessBranchesUseCase.execute('biz-1', {
        memberId: 'unassigned-member',
        roleId: 'basic-role',
      });

      expect(result).toEqual([]);
    });
  });

  describe('GetBranchByIdUseCase', () => {
    it('allows reading a branch that is in the staff member allowed list', async () => {
      vi.mocked(branchAccessFilter.resolveAllowedBranchIds).mockResolvedValue([
        'branch-3',
        'branch-2',
      ]);

      const branch = await getBranchByIdUseCase.execute('biz-1', 'branch-2', {
        memberId: 'staff-member-kalbe',
        roleId: 'receptionist-role',
      });

      expect(branch.id).toBe('branch-2');
    });

    it('throws ForbiddenError when a branch-restricted staff member requests an unassigned branch', async () => {
      vi.mocked(branchAccessFilter.resolveAllowedBranchIds).mockResolvedValue([
        'branch-3',
        'branch-2',
      ]);

      await expect(
        getBranchByIdUseCase.execute('biz-1', 'branch-1', {
          memberId: 'staff-member-kalbe',
          roleId: 'receptionist-role',
        }),
      ).rejects.toThrow(ForbiddenError);
    });

    it('throws ResourceNotFoundError before access check if branch does not exist', async () => {
      await expect(
        getBranchByIdUseCase.execute('biz-1', 'non-existent-branch', {
          memberId: 'staff-member-kalbe',
          roleId: 'receptionist-role',
        }),
      ).rejects.toThrow(ResourceNotFoundError);
    });
  });
});
