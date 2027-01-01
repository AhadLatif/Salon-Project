import {
  ConflictError,
  ForbiddenError,
  ResourceNotFoundError,
  ValidationError,
} from '@salon/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  BranchAccessViewer,
  IBranchAccessFilterPort,
} from '../src/application/ports/branch-access-filter.port.js';
import type {
  IBranchMediaPort,
  MediaAssetSummary,
} from '../src/application/ports/branch-media.port.js';
import type { IBranchRepository } from '../src/application/ports/branch-repository.port.js';
import {
  AttachBranchMediaUseCase,
  MAX_BRANCH_MEDIA_ITEMS,
} from '../src/application/use-cases/attach-branch-media.use-case.js';
import { DetachBranchMediaUseCase } from '../src/application/use-cases/detach-branch-media.use-case.js';
import { ListBranchMediaUseCase } from '../src/application/use-cases/list-branch-media.use-case.js';
import { ReorderBranchMediaUseCase } from '../src/application/use-cases/reorder-branch-media.use-case.js';
import type {
  BranchMediaEntity,
  BranchMediaPurpose,
} from '../src/domain/entities/branch-media.entity.js';

const businessId = '11111111-1111-4111-8111-111111111111';
const branchId = '22222222-2222-4222-8222-222222222222';
const otherBranchId = '33333333-3333-4333-8333-333333333333';
const media1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const media2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const media3 = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const ownerViewer: BranchAccessViewer = { memberId: 'owner-1', roleId: 'role-owner' };
const restrictedViewer: BranchAccessViewer = { memberId: 'staff-1', roleId: 'role-staff' };

function makeBranchMedia(
  mediaFileId: string,
  overrides: Partial<{ purpose: BranchMediaPurpose; sortOrder: number; isPrimary: boolean }> = {},
): BranchMediaEntity {
  const now = new Date('2027-01-01T10:00:00.000Z');
  return {
    businessId,
    branchId,
    mediaFileId,
    purpose: overrides.purpose ?? 'gallery_image',
    sortOrder: overrides.sortOrder ?? 0,
    isPrimary: overrides.isPrimary ?? false,
    createdAt: now,
    updatedAt: now,
  };
}

function makeAsset(id: string): MediaAssetSummary {
  return {
    id,
    businessId,
    mimeType: 'image/jpeg',
    fileSizeBytes: 51200,
    url: `https://cdn.example.com/tenants/${businessId}/${id}.jpg`,
  };
}

describe('Branch Media Use Cases (Venue Cover & Gallery)', () => {
  let branchRepository: IBranchRepository;
  let branchAccessFilter: IBranchAccessFilterPort;
  let mediaPort: IBranchMediaPort;

  beforeEach(() => {
    branchRepository = {
      create: vi.fn(),
      findById: vi.fn(),
      findAllByBusinessId: vi.fn(),
      update: vi.fn(),
      replaceOpeningHours: vi.fn(),
      delete: vi.fn(),
      isBranchInBusiness: vi.fn().mockResolvedValue(true),
      listBranchMedia: vi.fn().mockResolvedValue([]),
      countBranchMedia: vi.fn().mockResolvedValue(0),
      attachBranchMedia: vi.fn(),
      reorderBranchMedia: vi.fn(),
      detachBranchMedia: vi.fn(),
    };

    branchAccessFilter = {
      resolveAllowedBranchIds: vi.fn().mockResolvedValue('ALL'),
    };

    mediaPort = {
      assertTenantMediaAvailable: vi.fn(),
      getTenantMediaByIds: vi.fn().mockResolvedValue(new Map()),
    };
  });

  describe('AttachBranchMediaUseCase', () => {
    it('attaches tenant media and returns resolved response', async () => {
      const asset = makeAsset(media1);
      const attached = makeBranchMedia(media1, {
        purpose: 'cover_image',
        sortOrder: 0,
        isPrimary: true,
      });

      vi.mocked(branchRepository.countBranchMedia).mockResolvedValue(0);
      vi.mocked(mediaPort.assertTenantMediaAvailable).mockResolvedValue(asset);
      vi.mocked(branchRepository.attachBranchMedia).mockResolvedValue(attached);

      const useCase = new AttachBranchMediaUseCase(branchRepository, branchAccessFilter, mediaPort);
      const result = await useCase.execute(
        businessId,
        branchId,
        { mediaFileId: media1, purpose: 'cover_image', isPrimary: true },
        ownerViewer,
      );

      expect(mediaPort.assertTenantMediaAvailable).toHaveBeenCalledWith(businessId, media1);
      expect(branchRepository.attachBranchMedia).toHaveBeenCalledWith(businessId, branchId, {
        mediaFileId: media1,
        purpose: 'cover_image',
        sortOrder: 0,
        isPrimary: true,
      });
      expect(result).toMatchObject({
        branchId,
        mediaFileId: media1,
        purpose: 'cover_image',
        isPrimary: true,
        url: asset.url,
      });
    });

    it('rejects attaching when branch already has 20 media items (409 Conflict)', async () => {
      vi.mocked(branchRepository.countBranchMedia).mockResolvedValue(MAX_BRANCH_MEDIA_ITEMS);

      const useCase = new AttachBranchMediaUseCase(branchRepository, branchAccessFilter, mediaPort);

      await expect(
        useCase.execute(businessId, branchId, { mediaFileId: media1 }, ownerViewer),
      ).rejects.toThrow(new ConflictError('A branch can have at most 20 media items.'));
      expect(mediaPort.assertTenantMediaAvailable).not.toHaveBeenCalled();
      expect(branchRepository.attachBranchMedia).not.toHaveBeenCalled();
    });

    it('propagates 409 ConflictError when attaching a duplicate media file to the same branch', async () => {
      vi.mocked(mediaPort.assertTenantMediaAvailable).mockResolvedValue(makeAsset(media1));
      vi.mocked(branchRepository.attachBranchMedia).mockRejectedValue(
        new ConflictError('This media file is already attached to the branch.'),
      );

      const useCase = new AttachBranchMediaUseCase(branchRepository, branchAccessFilter, mediaPort);

      await expect(
        useCase.execute(businessId, branchId, { mediaFileId: media1 }, ownerViewer),
      ).rejects.toThrow(ConflictError);
    });

    it('passes isPrimary=true through for atomic primary swap in repository', async () => {
      const asset2 = makeAsset(media2);
      vi.mocked(branchRepository.countBranchMedia).mockResolvedValue(1);
      vi.mocked(mediaPort.assertTenantMediaAvailable).mockResolvedValue(asset2);
      vi.mocked(branchRepository.attachBranchMedia).mockResolvedValue(
        makeBranchMedia(media2, { purpose: 'cover_image', sortOrder: 1, isPrimary: true }),
      );

      const useCase = new AttachBranchMediaUseCase(branchRepository, branchAccessFilter, mediaPort);
      const res = await useCase.execute(
        businessId,
        branchId,
        { mediaFileId: media2, purpose: 'cover_image', isPrimary: true },
        ownerViewer,
      );

      expect(res.isPrimary).toBe(true);
      expect(branchRepository.attachBranchMedia).toHaveBeenCalledWith(businessId, branchId, {
        mediaFileId: media2,
        purpose: 'cover_image',
        sortOrder: 1,
        isPrimary: true,
      });
    });

    it('denies non-owner staff not assigned to the branch (403 Forbidden)', async () => {
      vi.mocked(branchAccessFilter.resolveAllowedBranchIds).mockResolvedValue([otherBranchId]);

      const useCase = new AttachBranchMediaUseCase(branchRepository, branchAccessFilter, mediaPort);

      await expect(
        useCase.execute(businessId, branchId, { mediaFileId: media1 }, restrictedViewer),
      ).rejects.toBeInstanceOf(ForbiddenError);
      expect(branchRepository.attachBranchMedia).not.toHaveBeenCalled();
    });

    it('fails closed when mediaPort is missing', async () => {
      const useCase = new AttachBranchMediaUseCase(branchRepository, branchAccessFilter);

      await expect(
        useCase.execute(businessId, branchId, { mediaFileId: media1 }, ownerViewer),
      ).rejects.toThrow('Security/wiring misconfiguration: mediaPort is required');
    });
  });

  describe('ReorderBranchMediaUseCase', () => {
    it('reorders attached items and returns resolved ordered media', async () => {
      const existing = [
        makeBranchMedia(media1, { sortOrder: 0, isPrimary: true }),
        makeBranchMedia(media2, { sortOrder: 1, isPrimary: false }),
      ];
      const updated = [
        makeBranchMedia(media2, { purpose: 'cover_image', sortOrder: 0, isPrimary: true }),
        makeBranchMedia(media1, { purpose: 'gallery_image', sortOrder: 1, isPrimary: false }),
      ];

      vi.mocked(branchRepository.listBranchMedia).mockResolvedValue(existing);
      vi.mocked(branchRepository.reorderBranchMedia).mockResolvedValue(updated);
      vi.mocked(mediaPort.getTenantMediaByIds).mockResolvedValue(
        new Map([
          [media1, makeAsset(media1)],
          [media2, makeAsset(media2)],
        ]),
      );

      const useCase = new ReorderBranchMediaUseCase(
        branchRepository,
        branchAccessFilter,
        mediaPort,
      );
      const result = await useCase.execute(
        businessId,
        branchId,
        [
          { mediaFileId: media2, purpose: 'cover_image', sortOrder: 0, isPrimary: true },
          { mediaFileId: media1, purpose: 'gallery_image', sortOrder: 1, isPrimary: false },
        ],
        ownerViewer,
      );

      expect(result.map((r) => r.mediaFileId)).toEqual([media2, media1]);
      expect(result[0]?.isPrimary).toBe(true);
    });

    it('rejects duplicate mediaFileId entries with ValidationError', async () => {
      const useCase = new ReorderBranchMediaUseCase(
        branchRepository,
        branchAccessFilter,
        mediaPort,
      );

      await expect(
        useCase.execute(
          businessId,
          branchId,
          [
            { mediaFileId: media1, sortOrder: 0, isPrimary: true },
            { mediaFileId: media1, sortOrder: 1, isPrimary: false },
          ],
          ownerViewer,
        ),
      ).rejects.toBeInstanceOf(ValidationError);
      expect(branchRepository.reorderBranchMedia).not.toHaveBeenCalled();
    });

    it('rejects multiple primary items with ValidationError', async () => {
      const useCase = new ReorderBranchMediaUseCase(
        branchRepository,
        branchAccessFilter,
        mediaPort,
      );

      await expect(
        useCase.execute(
          businessId,
          branchId,
          [
            { mediaFileId: media1, sortOrder: 0, isPrimary: true },
            { mediaFileId: media2, sortOrder: 1, isPrimary: true },
          ],
          ownerViewer,
        ),
      ).rejects.toBeInstanceOf(ValidationError);
      expect(branchRepository.reorderBranchMedia).not.toHaveBeenCalled();
    });

    it('rejects unknown mediaFileId not attached to the branch with ResourceNotFoundError', async () => {
      vi.mocked(branchRepository.listBranchMedia).mockResolvedValue([makeBranchMedia(media1)]);

      const useCase = new ReorderBranchMediaUseCase(
        branchRepository,
        branchAccessFilter,
        mediaPort,
      );

      await expect(
        useCase.execute(
          businessId,
          branchId,
          [
            { mediaFileId: media1, sortOrder: 0, isPrimary: true },
            { mediaFileId: media3, sortOrder: 1, isPrimary: false },
          ],
          ownerViewer,
        ),
      ).rejects.toBeInstanceOf(ResourceNotFoundError);
      expect(branchRepository.reorderBranchMedia).not.toHaveBeenCalled();
    });

    it('denies non-owner staff not assigned to the branch (403 Forbidden)', async () => {
      vi.mocked(branchAccessFilter.resolveAllowedBranchIds).mockResolvedValue([otherBranchId]);

      const useCase = new ReorderBranchMediaUseCase(
        branchRepository,
        branchAccessFilter,
        mediaPort,
      );

      await expect(
        useCase.execute(
          businessId,
          branchId,
          [{ mediaFileId: media1, sortOrder: 0, isPrimary: true }],
          restrictedViewer,
        ),
      ).rejects.toBeInstanceOf(ForbiddenError);
    });
  });

  describe('DetachBranchMediaUseCase', () => {
    it('detaches an attached media file and returns confirmation', async () => {
      vi.mocked(branchRepository.detachBranchMedia).mockResolvedValue(true);

      const useCase = new DetachBranchMediaUseCase(branchRepository, branchAccessFilter, mediaPort);
      const result = await useCase.execute(businessId, branchId, media1, ownerViewer);

      expect(result).toEqual({
        branchId,
        mediaFileId: media1,
        detached: true,
      });
    });

    it('throws ResourceNotFoundError (404) when media file is not attached to the branch', async () => {
      vi.mocked(branchRepository.detachBranchMedia).mockResolvedValue(false);

      const useCase = new DetachBranchMediaUseCase(branchRepository, branchAccessFilter, mediaPort);

      await expect(
        useCase.execute(businessId, branchId, media3, ownerViewer),
      ).rejects.toBeInstanceOf(ResourceNotFoundError);
    });

    it('denies non-owner staff not assigned to the branch (403 Forbidden)', async () => {
      vi.mocked(branchAccessFilter.resolveAllowedBranchIds).mockResolvedValue([otherBranchId]);

      const useCase = new DetachBranchMediaUseCase(branchRepository, branchAccessFilter, mediaPort);

      await expect(
        useCase.execute(businessId, branchId, media1, restrictedViewer),
      ).rejects.toBeInstanceOf(ForbiddenError);
      expect(branchRepository.detachBranchMedia).not.toHaveBeenCalled();
    });
  });

  describe('ListBranchMediaUseCase', () => {
    it('lists ordered branch media resolved with URLs and denies unassigned non-owners', async () => {
      vi.mocked(branchRepository.listBranchMedia).mockResolvedValue([
        makeBranchMedia(media1, { purpose: 'cover_image', sortOrder: 0, isPrimary: true }),
        makeBranchMedia(media2, { purpose: 'gallery_image', sortOrder: 1, isPrimary: false }),
      ]);
      vi.mocked(mediaPort.getTenantMediaByIds).mockResolvedValue(
        new Map([
          [media1, makeAsset(media1)],
          [media2, makeAsset(media2)],
        ]),
      );

      const useCase = new ListBranchMediaUseCase(branchRepository, branchAccessFilter, mediaPort);
      const items = await useCase.execute(businessId, branchId, ownerViewer);

      expect(items).toHaveLength(2);
      expect(items[0]?.mediaFileId).toBe(media1);
      expect(items[0]?.url).toBe(makeAsset(media1).url);

      vi.mocked(branchAccessFilter.resolveAllowedBranchIds).mockResolvedValue([otherBranchId]);
      await expect(useCase.execute(businessId, branchId, restrictedViewer)).rejects.toBeInstanceOf(
        ForbiddenError,
      );
    });
  });
});
