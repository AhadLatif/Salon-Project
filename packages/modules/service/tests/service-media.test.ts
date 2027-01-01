import { ConflictError, ResourceNotFoundError, ValidationError } from '@salon/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  attachServiceMediaSchema,
  reorderServiceMediaSchema,
} from '../src/api/dtos/service-media.schema.js';
import type {
  IServiceMediaPort,
  MediaAssetSummary,
} from '../src/application/ports/service-media.port.js';
import type { IServiceRepository } from '../src/application/ports/service-repository.port.js';
import { toServiceMediaItemResponse } from '../src/application/presenters/service-media.presenter.js';
import {
  AttachServiceMediaUseCase,
  MAX_SERVICE_MEDIA_ITEMS,
} from '../src/application/use-cases/attach-service-media.use-case.js';
import { DetachServiceMediaUseCase } from '../src/application/use-cases/detach-service-media.use-case.js';
import { ListServiceMediaUseCase } from '../src/application/use-cases/list-service-media.use-case.js';
import { ReorderServiceMediaUseCase } from '../src/application/use-cases/reorder-service-media.use-case.js';
import type { ServiceEntity } from '../src/domain/entities/service.entity.js';
import type { ServiceMediaEntity } from '../src/domain/entities/service-media.entity.js';

describe('Service Media Use Cases', () => {
  const businessId = '11111111-1111-4111-8111-111111111111';
  const categoryId = '22222222-2222-4222-8222-222222222222';
  const serviceId = '33333333-3333-4333-8333-333333333333';
  const mediaId1 = '44444444-4444-4444-8444-444444444444';
  const mediaId2 = '55555555-5555-4555-8555-555555555555';
  const unknownMediaId = '66666666-6666-4666-8666-666666666666';

  const makeService = (): ServiceEntity => ({
    id: serviceId,
    businessId,
    categoryId,
    name: 'Signature Balayage',
    description: 'Hand-painted highlights',
    defaultPrice: '180.00',
    defaultDurationMinutes: 120,
    bufferBeforeMinutes: 0,
    bufferAfterMinutes: 15,
    color: '#D4AF37',
    isBookable: true,
    isActive: true,
    createdAt: new Date('2026-01-10T00:00:00.000Z'),
    updatedAt: new Date('2026-01-10T00:00:00.000Z'),
  });

  const makeAsset = (id: string): MediaAssetSummary => ({
    id,
    businessId,
    mimeType: 'image/jpeg',
    fileSizeBytes: 51_200,
    url: `https://cdn.example.com/tenants/${businessId}/${id}.jpg`,
  });

  let mockServiceRepo: Partial<IServiceRepository>;
  let mockMediaPort: IServiceMediaPort;

  beforeEach(() => {
    mockServiceRepo = {
      findById: vi.fn().mockResolvedValue(makeService()),
      listServiceMedia: vi.fn().mockResolvedValue([]),
      countServiceMedia: vi.fn().mockResolvedValue(0),
      attachServiceMedia: vi.fn(),
      reorderServiceMedia: vi.fn(),
      detachServiceMedia: vi.fn(),
    };

    mockMediaPort = {
      assertTenantMediaAvailable: vi.fn(async (_bizId, id) => makeAsset(id)),
      getTenantMediaByIds: vi.fn(async (_bizId, ids) => {
        const map = new Map<string, MediaAssetSummary>();
        for (const id of ids) {
          map.set(id, makeAsset(id));
        }
        return map;
      }),
    };
  });

  describe('ListServiceMediaUseCase', () => {
    it('lists service media and batch-resolves public URLs', async () => {
      const rows: ServiceMediaEntity[] = [
        {
          businessId,
          serviceId,
          mediaFileId: mediaId1,
          purpose: 'cover_image',
          sortOrder: 0,
          isPrimary: true,
        },
        {
          businessId,
          serviceId,
          mediaFileId: mediaId2,
          purpose: 'gallery_image',
          sortOrder: 1,
          isPrimary: false,
        },
      ];
      mockServiceRepo.listServiceMedia = vi.fn().mockResolvedValue(rows);

      const useCase = new ListServiceMediaUseCase(
        mockServiceRepo as IServiceRepository,
        mockMediaPort,
      );
      const result = await useCase.execute(businessId, serviceId);

      expect(result).toHaveLength(2);
      expect(mockMediaPort.getTenantMediaByIds).toHaveBeenCalledWith(businessId, [
        mediaId1,
        mediaId2,
      ]);
      const firstItem = result[0];
      expect(firstItem).toBeDefined();
      if (!firstItem) throw new Error('Expected first service media item');
      expect(toServiceMediaItemResponse(firstItem)).toEqual({
        serviceId,
        mediaFileId: mediaId1,
        purpose: 'cover_image',
        sortOrder: 0,
        isPrimary: true,
        url: `https://cdn.example.com/tenants/${businessId}/${mediaId1}.jpg`,
        mimeType: 'image/jpeg',
        fileSizeBytes: 51_200,
      });
    });

    it('throws ResourceNotFoundError when service does not exist', async () => {
      mockServiceRepo.findById = vi.fn().mockResolvedValue(null);

      const useCase = new ListServiceMediaUseCase(
        mockServiceRepo as IServiceRepository,
        mockMediaPort,
      );
      await expect(useCase.execute(businessId, serviceId)).rejects.toThrow(ResourceNotFoundError);
    });
  });

  describe('AttachServiceMediaUseCase', () => {
    it('attaches cover image with primary swap and returns resolved URL', async () => {
      mockServiceRepo.countServiceMedia = vi.fn().mockResolvedValue(1);
      mockServiceRepo.attachServiceMedia = vi.fn().mockResolvedValue({
        businessId,
        serviceId,
        mediaFileId: mediaId2,
        purpose: 'cover_image',
        sortOrder: 0,
        isPrimary: true,
      });

      const useCase = new AttachServiceMediaUseCase(
        mockServiceRepo as IServiceRepository,
        mockMediaPort,
      );
      const item = await useCase.execute(businessId, serviceId, {
        mediaFileId: mediaId2,
        purpose: 'cover_image',
        sortOrder: 0,
        isPrimary: true,
      });

      expect(mockMediaPort.assertTenantMediaAvailable).toHaveBeenCalledWith(businessId, mediaId2);
      expect(mockServiceRepo.attachServiceMedia).toHaveBeenCalledWith(businessId, serviceId, {
        mediaFileId: mediaId2,
        purpose: 'cover_image',
        sortOrder: 0,
        isPrimary: true,
      });
      expect(item.isPrimary).toBe(true);
      expect(item.url).toBe(`https://cdn.example.com/tenants/${businessId}/${mediaId2}.jpg`);
    });

    it('enforces the 10-item per-service media cap with ConflictError', async () => {
      mockServiceRepo.countServiceMedia = vi.fn().mockResolvedValue(MAX_SERVICE_MEDIA_ITEMS);

      const useCase = new AttachServiceMediaUseCase(
        mockServiceRepo as IServiceRepository,
        mockMediaPort,
      );

      await expect(
        useCase.execute(businessId, serviceId, { mediaFileId: mediaId1 }),
      ).rejects.toThrow(ConflictError);

      expect(mockServiceRepo.attachServiceMedia).not.toHaveBeenCalled();
    });

    it('propagates ConflictError when media is already attached (duplicate PK)', async () => {
      mockServiceRepo.attachServiceMedia = vi
        .fn()
        .mockRejectedValue(
          new ConflictError('This media file is already attached to the service.'),
        );

      const useCase = new AttachServiceMediaUseCase(
        mockServiceRepo as IServiceRepository,
        mockMediaPort,
      );

      await expect(
        useCase.execute(businessId, serviceId, { mediaFileId: mediaId1 }),
      ).rejects.toThrow(ConflictError);
    });

    it('throws ResourceNotFoundError when service is missing or media is unavailable', async () => {
      mockServiceRepo.findById = vi.fn().mockResolvedValue(null);
      const useCase = new AttachServiceMediaUseCase(
        mockServiceRepo as IServiceRepository,
        mockMediaPort,
      );
      await expect(
        useCase.execute(businessId, serviceId, { mediaFileId: mediaId1 }),
      ).rejects.toThrow(ResourceNotFoundError);

      mockServiceRepo.findById = vi.fn().mockResolvedValue(makeService());
      mockMediaPort.assertTenantMediaAvailable = vi
        .fn()
        .mockRejectedValue(new ResourceNotFoundError('Media file not found'));

      await expect(
        useCase.execute(businessId, serviceId, { mediaFileId: mediaId1 }),
      ).rejects.toThrow(ResourceNotFoundError);
      expect(mockServiceRepo.attachServiceMedia).not.toHaveBeenCalled();
    });
  });

  describe('ReorderServiceMediaUseCase', () => {
    const existingRows: ServiceMediaEntity[] = [
      {
        businessId,
        serviceId,
        mediaFileId: mediaId1,
        purpose: 'cover_image',
        sortOrder: 0,
        isPrimary: true,
      },
      {
        businessId,
        serviceId,
        mediaFileId: mediaId2,
        purpose: 'gallery_image',
        sortOrder: 1,
        isPrimary: false,
      },
    ];

    it('reorders attached service media and swaps primary cleanly', async () => {
      mockServiceRepo.listServiceMedia = vi.fn().mockResolvedValue(existingRows);
      const reorderedRows: ServiceMediaEntity[] = [
        {
          businessId,
          serviceId,
          mediaFileId: mediaId2,
          purpose: 'cover_image',
          sortOrder: 0,
          isPrimary: true,
        },
        {
          businessId,
          serviceId,
          mediaFileId: mediaId1,
          purpose: 'gallery_image',
          sortOrder: 1,
          isPrimary: false,
        },
      ];
      mockServiceRepo.reorderServiceMedia = vi.fn().mockResolvedValue(reorderedRows);

      const useCase = new ReorderServiceMediaUseCase(
        mockServiceRepo as IServiceRepository,
        mockMediaPort,
      );

      const result = await useCase.execute(businessId, serviceId, [
        { mediaFileId: mediaId2, purpose: 'cover_image', sortOrder: 0, isPrimary: true },
        { mediaFileId: mediaId1, purpose: 'gallery_image', sortOrder: 1, isPrimary: false },
      ]);

      expect(result[0]?.mediaFileId).toBe(mediaId2);
      expect(result[0]?.isPrimary).toBe(true);
      expect(result[0]?.url).toBe(`https://cdn.example.com/tenants/${businessId}/${mediaId2}.jpg`);
    });

    it('rejects empty payload, duplicate mediaFileId, and multiple isPrimary flags with ValidationError', async () => {
      mockServiceRepo.listServiceMedia = vi.fn().mockResolvedValue(existingRows);
      const useCase = new ReorderServiceMediaUseCase(
        mockServiceRepo as IServiceRepository,
        mockMediaPort,
      );

      await expect(useCase.execute(businessId, serviceId, [])).rejects.toThrow(ValidationError);

      await expect(
        useCase.execute(businessId, serviceId, [
          { mediaFileId: mediaId1, sortOrder: 0, isPrimary: true },
          { mediaFileId: mediaId1, sortOrder: 1, isPrimary: false },
        ]),
      ).rejects.toThrow(ValidationError);

      await expect(
        useCase.execute(businessId, serviceId, [
          { mediaFileId: mediaId1, sortOrder: 0, isPrimary: true },
          { mediaFileId: mediaId2, sortOrder: 1, isPrimary: true },
        ]),
      ).rejects.toThrow(ValidationError);

      expect(mockServiceRepo.reorderServiceMedia).not.toHaveBeenCalled();
    });

    it('rejects unknown/unattached mediaFileId with ResourceNotFoundError', async () => {
      mockServiceRepo.listServiceMedia = vi.fn().mockResolvedValue(existingRows);
      const useCase = new ReorderServiceMediaUseCase(
        mockServiceRepo as IServiceRepository,
        mockMediaPort,
      );

      await expect(
        useCase.execute(businessId, serviceId, [
          { mediaFileId: unknownMediaId, sortOrder: 0, isPrimary: true },
        ]),
      ).rejects.toThrow(ResourceNotFoundError);

      expect(mockServiceRepo.reorderServiceMedia).not.toHaveBeenCalled();
    });
  });

  describe('DetachServiceMediaUseCase', () => {
    it('detaches an attached media item and returns confirmation', async () => {
      mockServiceRepo.detachServiceMedia = vi.fn().mockResolvedValue(true);

      const useCase = new DetachServiceMediaUseCase(
        mockServiceRepo as IServiceRepository,
        mockMediaPort,
      );
      const result = await useCase.execute(businessId, serviceId, mediaId1);

      expect(result).toEqual({
        serviceId,
        mediaFileId: mediaId1,
        removed: true,
      });
    });

    it('throws ResourceNotFoundError when service or attachment does not exist', async () => {
      mockServiceRepo.detachServiceMedia = vi.fn().mockResolvedValue(false);

      const useCase = new DetachServiceMediaUseCase(
        mockServiceRepo as IServiceRepository,
        mockMediaPort,
      );
      await expect(useCase.execute(businessId, serviceId, mediaId1)).rejects.toThrow(
        ResourceNotFoundError,
      );

      mockServiceRepo.findById = vi.fn().mockResolvedValue(null);
      await expect(useCase.execute(businessId, serviceId, mediaId1)).rejects.toThrow(
        ResourceNotFoundError,
      );
    });
  });

  describe('Fail-Closed Guard & DTO Validation', () => {
    it('fails closed on all service media use cases when mediaPort is omitted', async () => {
      const listUC = new ListServiceMediaUseCase(mockServiceRepo as IServiceRepository);
      const attachUC = new AttachServiceMediaUseCase(mockServiceRepo as IServiceRepository);
      const reorderUC = new ReorderServiceMediaUseCase(mockServiceRepo as IServiceRepository);
      const detachUC = new DetachServiceMediaUseCase(mockServiceRepo as IServiceRepository);

      await expect(listUC.execute(businessId, serviceId)).rejects.toThrow(/mediaPort is required/i);
      await expect(
        attachUC.execute(businessId, serviceId, { mediaFileId: mediaId1 }),
      ).rejects.toThrow(/mediaPort is required/i);
      await expect(
        reorderUC.execute(businessId, serviceId, [
          { mediaFileId: mediaId1, sortOrder: 0, isPrimary: true },
        ]),
      ).rejects.toThrow(/mediaPort is required/i);
      await expect(detachUC.execute(businessId, serviceId, mediaId1)).rejects.toThrow(
        /mediaPort is required/i,
      );
    });

    it('validates attach and reorder DTO schemas', () => {
      const parsedAttach = attachServiceMediaSchema.safeParse({ mediaFileId: mediaId1 });
      expect(parsedAttach.success).toBe(true);
      if (parsedAttach.success) {
        expect(parsedAttach.data).toEqual({
          mediaFileId: mediaId1,
          purpose: 'gallery_image',
          sortOrder: 0,
          isPrimary: false,
        });
      }

      const emptyReorder = reorderServiceMediaSchema.safeParse({ items: [] });
      expect(emptyReorder.success).toBe(false);

      const negativeSort = attachServiceMediaSchema.safeParse({
        mediaFileId: mediaId1,
        sortOrder: -2,
      });
      expect(negativeSort.success).toBe(false);
    });
  });
});
