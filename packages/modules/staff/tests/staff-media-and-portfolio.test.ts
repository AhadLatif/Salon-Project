import { ConflictError, ResourceNotFoundError } from '@salon/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addStaffPortfolioItemSchema,
  updateStaffPortfolioItemSchema,
} from '../src/api/dtos/staff-portfolio.schema.js';
import type { IBusinessMemberValidator } from '../src/application/ports/business-member-validator.port.js';
import type { IServiceValidator } from '../src/application/ports/service-validator.port.js';
import type {
  IStaffMediaPort,
  MediaAssetSummary,
} from '../src/application/ports/staff-media.port.js';
import type { IStaffOnboardingPort } from '../src/application/ports/staff-onboarding.port.js';
import type { IStaffRepository } from '../src/application/ports/staff-repository.port.js';
import { toStaffMemberResponse } from '../src/application/presenters/staff-member.presenter.js';
import { toStaffPortfolioItemResponse } from '../src/application/presenters/staff-portfolio.presenter.js';
import {
  AddStaffPortfolioItemUseCase,
  MAX_STAFF_PORTFOLIO_ITEMS,
} from '../src/application/use-cases/add-staff-portfolio-item.use-case.js';
import { CreateStaffMemberUseCase } from '../src/application/use-cases/create-staff-member.use-case.js';
import { GetStaffMemberDetailsUseCase } from '../src/application/use-cases/get-staff-member-details.use-case.js';
import { GetStaffMembersUseCase } from '../src/application/use-cases/get-staff-members.use-case.js';
import { ListStaffPortfolioUseCase } from '../src/application/use-cases/list-staff-portfolio.use-case.js';
import { OnboardStaffMemberUseCase } from '../src/application/use-cases/onboard-staff-member.use-case.js';
import { RemoveStaffPortfolioItemUseCase } from '../src/application/use-cases/remove-staff-portfolio-item.use-case.js';
import { UpdateStaffMemberUseCase } from '../src/application/use-cases/update-staff-member.use-case.js';
import { UpdateStaffPortfolioItemUseCase } from '../src/application/use-cases/update-staff-portfolio-item.use-case.js';
import type { StaffMemberEntity } from '../src/domain/entities/staff-member.entity.js';
import type { StaffPortfolioEntity } from '../src/domain/entities/staff-portfolio.entity.js';

describe('Staff Avatar Validation/Hydration & Portfolio Use Cases', () => {
  const businessId = '11111111-1111-4111-8111-111111111111';
  const staffMemberId = '22222222-2222-4222-8222-222222222222';
  const businessMemberId = '33333333-3333-4333-8333-333333333333';
  const mediaId1 = '44444444-4444-4444-8444-444444444444';
  const mediaId2 = '55555555-5555-4555-8555-555555555555';
  const serviceId = '66666666-6666-4666-8666-666666666666';

  const makeStaffEntity = (overrides: Partial<StaffMemberEntity> = {}): StaffMemberEntity => ({
    id: staffMemberId,
    businessId,
    businessMemberId,
    status: 'active',
    displayName: 'Maya Stylist',
    jobTitle: 'Senior Stylist',
    biography: 'Color specialist',
    avatarMediaId: null,
    employmentType: 'full_time',
    hireDate: '2026-01-10',
    excludeFromAutoAssignment: false,
    languages: ['English'],
    socialLinks: null,
    createdAt: new Date('2026-01-10T00:00:00.000Z'),
    updatedAt: new Date('2026-01-10T00:00:00.000Z'),
    ...overrides,
  });

  const makeMediaAsset = (id: string): MediaAssetSummary => ({
    id,
    businessId,
    mimeType: 'image/webp',
    fileSizeBytes: 24_576,
    url: `https://cdn.example.com/tenants/${businessId}/${id}.webp`,
  });

  let mockStaffRepo: Partial<IStaffRepository>;
  let mockMemberValidator: IBusinessMemberValidator;
  let mockServiceValidator: IServiceValidator;
  let mockOnboardingPort: Partial<IStaffOnboardingPort>;
  let mockMediaPort: IStaffMediaPort;

  beforeEach(() => {
    mockStaffRepo = {
      create: vi.fn(),
      findById: vi.fn(),
      findAnyByBusinessMemberId: vi.fn().mockResolvedValue(null),
      findAllByBusinessId: vi.fn(),
      update: vi.fn(),
      getBranchAssignments: vi.fn().mockResolvedValue([]),
      getServiceAssignments: vi.fn().mockResolvedValue([]),
      getWorkSchedules: vi.fn().mockResolvedValue([]),
      listPortfolio: vi.fn(),
      countPortfolio: vi.fn(),
      addPortfolioItem: vi.fn(),
      updatePortfolioItem: vi.fn(),
      removePortfolioItem: vi.fn(),
    };

    mockMemberValidator = {
      isBusinessMemberInBusiness: vi.fn().mockResolvedValue(true),
    };

    mockServiceValidator = {
      isServiceInBusiness: vi.fn().mockResolvedValue(true),
    };

    mockOnboardingPort = {
      getMembersAccessMetadata: vi.fn().mockResolvedValue(new Map()),
      provisionStaffMembership: vi.fn().mockResolvedValue({
        businessId,
        businessName: 'Glow Salon',
        businessMemberId,
        userId: '77777777-7777-4777-8777-777777777777',
        email: null,
        roleId: '88888888-8888-4888-8888-888888888888',
        roleName: 'Stylist',
        invitationStatus: 'schedule_only',
        shouldSendInvitation: false,
        createdUser: false,
        createdMembership: true,
      }),
      rollbackProvisionedMembership: vi.fn(),
      dispatchInvitationForProvisionedMember: vi.fn(),
    };

    mockMediaPort = {
      assertTenantMediaAvailable: vi.fn(async (_bizId, id) => makeMediaAsset(id)),
      getTenantMediaByIds: vi.fn(async (_bizId, ids) => {
        const map = new Map<string, MediaAssetSummary>();
        for (const id of ids) {
          map.set(id, makeMediaAsset(id));
        }
        return map;
      }),
    };
  });

  describe('Staff Avatar Validation & URL Hydration', () => {
    it('validates avatarMediaId on CreateStaffMemberUseCase and hydrates avatarUrl', async () => {
      const created = makeStaffEntity({ avatarMediaId: mediaId1 });
      mockStaffRepo.create = vi.fn().mockResolvedValue(created);

      const useCase = new CreateStaffMemberUseCase(
        mockStaffRepo as IStaffRepository,
        mockMemberValidator,
        mockOnboardingPort as IStaffOnboardingPort,
        mockMediaPort,
      );

      const result = await useCase.execute({
        businessId,
        businessMemberId,
        displayName: 'Maya Stylist',
        avatarMediaId: mediaId1,
      });

      expect(mockMediaPort.assertTenantMediaAvailable).toHaveBeenCalledWith(businessId, mediaId1);
      expect(result.avatarUrl).toBe(
        `https://cdn.example.com/tenants/${businessId}/${mediaId1}.webp`,
      );

      const presented = toStaffMemberResponse(result);
      expect(presented.avatarMediaId).toBe(mediaId1);
      expect(presented.avatarUrl).toBe(result.avatarUrl);
    });

    it('rejects missing/cross-tenant avatarMediaId with 404 before inserting staff record', async () => {
      mockMediaPort.assertTenantMediaAvailable = vi
        .fn()
        .mockRejectedValue(new ResourceNotFoundError('Media file not found'));

      const useCase = new CreateStaffMemberUseCase(
        mockStaffRepo as IStaffRepository,
        mockMemberValidator,
        undefined,
        mockMediaPort,
      );

      await expect(
        useCase.execute({
          businessId,
          businessMemberId,
          displayName: 'Maya Stylist',
          avatarMediaId: mediaId1,
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      expect(mockStaffRepo.create).not.toHaveBeenCalled();
    });

    it('fails closed when CreateStaffMemberUseCase receives non-null avatarMediaId without mediaPort', async () => {
      const useCase = new CreateStaffMemberUseCase(
        mockStaffRepo as IStaffRepository,
        mockMemberValidator,
      );

      await expect(
        useCase.execute({
          businessId,
          businessMemberId,
          displayName: 'Maya Stylist',
          avatarMediaId: mediaId1,
        }),
      ).rejects.toThrow(/mediaPort is required/i);
      expect(mockStaffRepo.create).not.toHaveBeenCalled();
    });

    it('validates avatarMediaId on OnboardStaffMemberUseCase before provisioning membership', async () => {
      mockMediaPort.assertTenantMediaAvailable = vi
        .fn()
        .mockRejectedValue(new ResourceNotFoundError('Media file not found'));

      const useCase = new OnboardStaffMemberUseCase(
        mockStaffRepo as IStaffRepository,
        mockOnboardingPort as IStaffOnboardingPort,
        mockMediaPort,
      );

      await expect(
        useCase.execute({
          businessId,
          firstName: 'Maya',
          lastName: 'Stylist',
          avatarMediaId: mediaId1,
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      expect(mockOnboardingPort.provisionStaffMembership).not.toHaveBeenCalled();
    });

    it('hydrates avatarUrl on OnboardStaffMemberUseCase when avatarMediaId is valid', async () => {
      mockStaffRepo.create = vi
        .fn()
        .mockResolvedValue(makeStaffEntity({ avatarMediaId: mediaId1 }));

      const useCase = new OnboardStaffMemberUseCase(
        mockStaffRepo as IStaffRepository,
        mockOnboardingPort as IStaffOnboardingPort,
        mockMediaPort,
      );

      const { staff } = await useCase.execute({
        businessId,
        firstName: 'Maya',
        lastName: 'Stylist',
        avatarMediaId: mediaId1,
      });

      expect(mockMediaPort.assertTenantMediaAvailable).toHaveBeenCalledWith(businessId, mediaId1);
      expect(staff.avatarUrl).toBe(
        `https://cdn.example.com/tenants/${businessId}/${mediaId1}.webp`,
      );
    });

    it('validates new avatarMediaId and preserves existing avatarUrl on UpdateStaffMemberUseCase', async () => {
      mockStaffRepo.findById = vi
        .fn()
        .mockResolvedValue(makeStaffEntity({ avatarMediaId: mediaId1 }));
      mockStaffRepo.update = vi
        .fn()
        .mockResolvedValue(makeStaffEntity({ avatarMediaId: mediaId2 }));

      const useCase = new UpdateStaffMemberUseCase(
        mockStaffRepo as IStaffRepository,
        mockOnboardingPort as IStaffOnboardingPort,
        mockMediaPort,
      );

      const updated = await useCase.execute(businessId, staffMemberId, {
        avatarMediaId: mediaId2,
      });
      expect(mockMediaPort.assertTenantMediaAvailable).toHaveBeenCalledWith(businessId, mediaId2);
      expect(updated.avatarUrl).toBe(
        `https://cdn.example.com/tenants/${businessId}/${mediaId2}.webp`,
      );

      // Updating an unrelated field should hydrate the existing avatarMediaId
      mockStaffRepo.update = vi
        .fn()
        .mockResolvedValue(makeStaffEntity({ jobTitle: 'Lead Stylist', avatarMediaId: mediaId1 }));
      const patchedTitle = await useCase.execute(businessId, staffMemberId, {
        jobTitle: 'Lead Stylist',
      });
      expect(mockMediaPort.getTenantMediaByIds).toHaveBeenCalledWith(businessId, [mediaId1]);
      expect(patchedTitle.avatarUrl).toBe(
        `https://cdn.example.com/tenants/${businessId}/${mediaId1}.webp`,
      );

      // Clearing avatarMediaId sets avatarUrl to null
      mockStaffRepo.update = vi.fn().mockResolvedValue(makeStaffEntity({ avatarMediaId: null }));
      const cleared = await useCase.execute(businessId, staffMemberId, {
        avatarMediaId: null,
      });
      expect(cleared.avatarUrl).toBeNull();
    });

    it('batch-resolves avatarUrl in GetStaffMembersUseCase and single-resolves in GetStaffMemberDetailsUseCase', async () => {
      const staffWithAvatar = makeStaffEntity({ id: staffMemberId, avatarMediaId: mediaId1 });
      const staffWithoutAvatar = makeStaffEntity({
        id: '99999999-9999-4999-8999-999999999999',
        avatarMediaId: null,
      });

      mockStaffRepo.findAllByBusinessId = vi
        .fn()
        .mockResolvedValue([staffWithAvatar, staffWithoutAvatar]);
      mockStaffRepo.findById = vi.fn().mockResolvedValue(staffWithAvatar);

      const listUseCase = new GetStaffMembersUseCase(
        mockStaffRepo as IStaffRepository,
        mockOnboardingPort as IStaffOnboardingPort,
        mockMediaPort,
      );
      const list = await listUseCase.execute(businessId);

      expect(mockMediaPort.getTenantMediaByIds).toHaveBeenCalledWith(businessId, [mediaId1]);
      expect(list[0]?.avatarUrl).toBe(
        `https://cdn.example.com/tenants/${businessId}/${mediaId1}.webp`,
      );
      expect(list[1]?.avatarUrl).toBeNull();

      const detailsUseCase = new GetStaffMemberDetailsUseCase(
        mockStaffRepo as IStaffRepository,
        mockOnboardingPort as IStaffOnboardingPort,
        mockMediaPort,
      );
      const details = await detailsUseCase.execute(businessId, staffMemberId);
      expect(details.avatarUrl).toBe(
        `https://cdn.example.com/tenants/${businessId}/${mediaId1}.webp`,
      );
    });
  });

  describe('Staff Portfolio CRUD Use Cases', () => {
    it('lists and hydrates portfolio items in order', async () => {
      mockStaffRepo.findById = vi.fn().mockResolvedValue(makeStaffEntity());
      const rows: StaffPortfolioEntity[] = [
        {
          businessId,
          staffMemberId,
          mediaFileId: mediaId1,
          serviceId,
          caption: 'Balayage',
          displayOrder: 0,
        },
        {
          businessId,
          staffMemberId,
          mediaFileId: mediaId2,
          serviceId: null,
          caption: null,
          displayOrder: 1,
        },
      ];
      mockStaffRepo.listPortfolio = vi.fn().mockResolvedValue(rows);

      const useCase = new ListStaffPortfolioUseCase(
        mockStaffRepo as IStaffRepository,
        mockMediaPort,
      );
      const items = await useCase.execute(businessId, staffMemberId);

      expect(items).toHaveLength(2);
      expect(mockMediaPort.getTenantMediaByIds).toHaveBeenCalledWith(businessId, [
        mediaId1,
        mediaId2,
      ]);
      const firstItem = items[0];
      expect(firstItem).toBeDefined();
      if (!firstItem) throw new Error('Expected first portfolio item');
      expect(toStaffPortfolioItemResponse(firstItem)).toMatchObject({
        staffMemberId,
        mediaFileId: mediaId1,
        serviceId,
        caption: 'Balayage',
        displayOrder: 0,
        url: `https://cdn.example.com/tenants/${businessId}/${mediaId1}.webp`,
        mimeType: 'image/webp',
        fileSizeBytes: 24_576,
      });
    });

    it('adds a portfolio item with valid media and service tag', async () => {
      mockStaffRepo.findById = vi.fn().mockResolvedValue(makeStaffEntity());
      mockStaffRepo.countPortfolio = vi.fn().mockResolvedValue(2);
      mockStaffRepo.addPortfolioItem = vi.fn().mockResolvedValue({
        businessId,
        staffMemberId,
        mediaFileId: mediaId1,
        serviceId,
        caption: 'Fresh fade',
        displayOrder: 3,
      });

      const useCase = new AddStaffPortfolioItemUseCase(
        mockStaffRepo as IStaffRepository,
        mockServiceValidator,
        mockMediaPort,
      );

      const item = await useCase.execute(businessId, staffMemberId, {
        mediaFileId: mediaId1,
        serviceId,
        caption: '  Fresh fade  ',
        displayOrder: 3,
      });

      expect(mockMediaPort.assertTenantMediaAvailable).toHaveBeenCalledWith(businessId, mediaId1);
      expect(mockServiceValidator.isServiceInBusiness).toHaveBeenCalledWith(businessId, serviceId);
      expect(mockStaffRepo.addPortfolioItem).toHaveBeenCalledWith(businessId, staffMemberId, {
        mediaFileId: mediaId1,
        serviceId,
        caption: 'Fresh fade',
        displayOrder: 3,
      });
      expect(item.url).toBe(`https://cdn.example.com/tenants/${businessId}/${mediaId1}.webp`);
    });

    it('enforces the 30-item portfolio cap with ConflictError', async () => {
      mockStaffRepo.findById = vi.fn().mockResolvedValue(makeStaffEntity());
      mockStaffRepo.countPortfolio = vi.fn().mockResolvedValue(MAX_STAFF_PORTFOLIO_ITEMS);

      const useCase = new AddStaffPortfolioItemUseCase(
        mockStaffRepo as IStaffRepository,
        mockServiceValidator,
        mockMediaPort,
      );

      await expect(
        useCase.execute(businessId, staffMemberId, { mediaFileId: mediaId1 }),
      ).rejects.toThrow(ConflictError);

      expect(mockStaffRepo.addPortfolioItem).not.toHaveBeenCalled();
    });

    it('surfaces ConflictError on duplicate media in portfolio', async () => {
      mockStaffRepo.findById = vi.fn().mockResolvedValue(makeStaffEntity());
      mockStaffRepo.countPortfolio = vi.fn().mockResolvedValue(1);
      mockStaffRepo.addPortfolioItem = vi
        .fn()
        .mockRejectedValue(new ConflictError('This media file is already in the staff portfolio.'));

      const useCase = new AddStaffPortfolioItemUseCase(
        mockStaffRepo as IStaffRepository,
        mockServiceValidator,
        mockMediaPort,
      );

      await expect(
        useCase.execute(businessId, staffMemberId, { mediaFileId: mediaId1 }),
      ).rejects.toThrow(ConflictError);
    });

    it('returns 404 ResourceNotFoundError when serviceId does not belong to business', async () => {
      mockStaffRepo.findById = vi.fn().mockResolvedValue(makeStaffEntity());
      mockStaffRepo.countPortfolio = vi.fn().mockResolvedValue(0);
      mockServiceValidator.isServiceInBusiness = vi.fn().mockResolvedValue(false);

      const useCase = new AddStaffPortfolioItemUseCase(
        mockStaffRepo as IStaffRepository,
        mockServiceValidator,
        mockMediaPort,
      );

      await expect(
        useCase.execute(businessId, staffMemberId, {
          mediaFileId: mediaId1,
          serviceId,
        }),
      ).rejects.toThrow(ResourceNotFoundError);

      expect(mockStaffRepo.addPortfolioItem).not.toHaveBeenCalled();
    });

    it('returns 404 ResourceNotFoundError when mediaFileId is unavailable or cross-tenant', async () => {
      mockStaffRepo.findById = vi.fn().mockResolvedValue(makeStaffEntity());
      mockStaffRepo.countPortfolio = vi.fn().mockResolvedValue(0);
      mockMediaPort.assertTenantMediaAvailable = vi
        .fn()
        .mockRejectedValue(new ResourceNotFoundError('Media file not found'));

      const useCase = new AddStaffPortfolioItemUseCase(
        mockStaffRepo as IStaffRepository,
        mockServiceValidator,
        mockMediaPort,
      );

      await expect(
        useCase.execute(businessId, staffMemberId, { mediaFileId: mediaId1 }),
      ).rejects.toThrow(ResourceNotFoundError);
      expect(mockStaffRepo.addPortfolioItem).not.toHaveBeenCalled();
    });

    it('updates a portfolio item and validates serviceId when non-null', async () => {
      mockStaffRepo.findById = vi.fn().mockResolvedValue(makeStaffEntity());
      mockStaffRepo.updatePortfolioItem = vi.fn().mockResolvedValue({
        businessId,
        staffMemberId,
        mediaFileId: mediaId1,
        serviceId,
        caption: 'Updated look',
        displayOrder: 2,
      });

      const useCase = new UpdateStaffPortfolioItemUseCase(
        mockStaffRepo as IStaffRepository,
        mockServiceValidator,
        mockMediaPort,
      );

      const updated = await useCase.execute(businessId, staffMemberId, mediaId1, {
        serviceId,
        caption: 'Updated look',
        displayOrder: 2,
      });

      expect(updated.caption).toBe('Updated look');
      expect(updated.url).toBe(`https://cdn.example.com/tenants/${businessId}/${mediaId1}.webp`);

      // Invalid serviceId on update returns 404
      mockServiceValidator.isServiceInBusiness = vi.fn().mockResolvedValue(false);
      await expect(
        useCase.execute(businessId, staffMemberId, mediaId1, { serviceId }),
      ).rejects.toThrow(ResourceNotFoundError);
    });

    it('returns 404 when updating or removing a portfolio item that does not exist', async () => {
      mockStaffRepo.findById = vi.fn().mockResolvedValue(makeStaffEntity());
      mockStaffRepo.updatePortfolioItem = vi.fn().mockResolvedValue(null);
      mockStaffRepo.removePortfolioItem = vi.fn().mockResolvedValue(false);

      const updateUseCase = new UpdateStaffPortfolioItemUseCase(
        mockStaffRepo as IStaffRepository,
        mockServiceValidator,
        mockMediaPort,
      );
      await expect(
        updateUseCase.execute(businessId, staffMemberId, mediaId1, { caption: 'Test' }),
      ).rejects.toThrow(ResourceNotFoundError);

      const removeUseCase = new RemoveStaffPortfolioItemUseCase(
        mockStaffRepo as IStaffRepository,
        mockMediaPort,
      );
      await expect(removeUseCase.execute(businessId, staffMemberId, mediaId1)).rejects.toThrow(
        ResourceNotFoundError,
      );
    });

    it('removes a portfolio item and returns structured confirmation', async () => {
      mockStaffRepo.findById = vi.fn().mockResolvedValue(makeStaffEntity());
      mockStaffRepo.removePortfolioItem = vi.fn().mockResolvedValue(true);

      const removeUseCase = new RemoveStaffPortfolioItemUseCase(
        mockStaffRepo as IStaffRepository,
        mockMediaPort,
      );
      const result = await removeUseCase.execute(businessId, staffMemberId, mediaId1);

      expect(result).toEqual({
        staffMemberId,
        mediaFileId: mediaId1,
        removed: true,
      });
    });

    it('fails closed on all portfolio use cases when mediaPort is omitted', async () => {
      const listUC = new ListStaffPortfolioUseCase(mockStaffRepo as IStaffRepository);
      const addUC = new AddStaffPortfolioItemUseCase(
        mockStaffRepo as IStaffRepository,
        mockServiceValidator,
      );
      const updateUC = new UpdateStaffPortfolioItemUseCase(
        mockStaffRepo as IStaffRepository,
        mockServiceValidator,
      );
      const removeUC = new RemoveStaffPortfolioItemUseCase(mockStaffRepo as IStaffRepository);

      await expect(listUC.execute(businessId, staffMemberId)).rejects.toThrow(
        /mediaPort is required/i,
      );
      await expect(
        addUC.execute(businessId, staffMemberId, { mediaFileId: mediaId1 }),
      ).rejects.toThrow(/mediaPort is required/i);
      await expect(
        updateUC.execute(businessId, staffMemberId, mediaId1, { caption: 'x' }),
      ).rejects.toThrow(/mediaPort is required/i);
      await expect(removeUC.execute(businessId, staffMemberId, mediaId1)).rejects.toThrow(
        /mediaPort is required/i,
      );
    });

    it('validates portfolio DTO schemas properly', () => {
      const parsedAdd = addStaffPortfolioItemSchema.safeParse({
        mediaFileId: mediaId1,
        caption: '  Layered cut  ',
      });
      expect(parsedAdd.success).toBe(true);
      if (parsedAdd.success) {
        expect(parsedAdd.data.caption).toBe('Layered cut');
        expect(parsedAdd.data.displayOrder).toBe(0);
      }

      const emptyUpdate = updateStaffPortfolioItemSchema.safeParse({});
      expect(emptyUpdate.success).toBe(false);

      const negativeOrder = addStaffPortfolioItemSchema.safeParse({
        mediaFileId: mediaId1,
        displayOrder: -1,
      });
      expect(negativeOrder.success).toBe(false);
    });
  });
});
