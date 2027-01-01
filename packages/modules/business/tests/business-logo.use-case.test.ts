import { ResourceNotFoundError } from '@salon/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  IBusinessMediaPort,
  MediaAssetSummary,
} from '../src/application/ports/business-media.port.js';
import type { IBusinessRepository } from '../src/application/ports/business-repository.port.js';
import { toBusinessResponse } from '../src/application/presenters/business.presenter.js';
import { GetBusinessByIdUseCase } from '../src/application/use-cases/get-business-by-id.use-case.js';
import { GetMyBusinessesUseCase } from '../src/application/use-cases/get-my-businesses.use-case.js';
import { RemoveBusinessLogoUseCase } from '../src/application/use-cases/remove-business-logo.use-case.js';
import { SetBusinessLogoUseCase } from '../src/application/use-cases/set-business-logo.use-case.js';
import { UpdateBusinessUseCase } from '../src/application/use-cases/update-business.use-case.js';
import type { BusinessEntity } from '../src/domain/entities/business.entity.js';
import type { BusinessMediaEntity } from '../src/domain/entities/business-media.entity.js';

function makeBusiness(id: string, name: string): BusinessEntity {
  const now = new Date('2027-01-01T10:00:00.000Z');
  return {
    id,
    slug: name.toLowerCase().replace(/\s+/g, '-'),
    name,
    description: null,
    email: 'owner@salon.test',
    phoneNumber: '+12025550101',
    status: 'active',
    isPublished: true,
    socialLinks: null,
    verifiedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

function makeMediaRecord(businessId: string, mediaFileId: string): BusinessMediaEntity {
  const now = new Date('2027-01-01T10:00:00.000Z');
  return {
    businessId,
    mediaFileId,
    purpose: 'logo',
    createdAt: now,
    updatedAt: now,
  };
}

function makeAsset(businessId: string, id: string): MediaAssetSummary {
  return {
    id,
    businessId,
    mimeType: 'image/webp',
    fileSizeBytes: 24576,
    url: `https://cdn.example.com/tenants/${businessId}/${id}.webp`,
  };
}

describe('Business Brand Logo Use Cases & Enrichment', () => {
  const bizA = '11111111-1111-4111-8111-111111111111';
  const bizB = '22222222-2222-4222-8222-222222222222';
  const mediaA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const mediaB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

  let repository: IBusinessRepository;
  let mediaPort: IBusinessMediaPort;

  beforeEach(() => {
    repository = {
      findById: vi.fn(),
      findBySlug: vi.fn(),
      exists: vi.fn(),
      getOwnerUserId: vi.fn(),
      getMembership: vi.fn(),
      getUserBusinesses: vi.fn(),
      createWithOwner: vi.fn(),
      update: vi.fn(),
      isBusinessMemberInBusiness: vi.fn(),
      isSoleOwner: vi.fn(),
      upsertBusinessLogo: vi.fn(),
      deleteBusinessLogo: vi.fn(),
      findBusinessLogo: vi.fn(),
      findBusinessLogosByBusinessIds: vi.fn(),
    };

    mediaPort = {
      assertTenantMediaAvailable: vi.fn(),
      getTenantMediaByIds: vi.fn(),
    };
  });

  describe('SetBusinessLogoUseCase', () => {
    it('validates tenant media and upserts the business logo', async () => {
      const asset = makeAsset(bizA, mediaA);
      vi.mocked(mediaPort.assertTenantMediaAvailable).mockResolvedValue(asset);
      vi.mocked(repository.upsertBusinessLogo).mockResolvedValue(makeMediaRecord(bizA, mediaA));

      const useCase = new SetBusinessLogoUseCase(repository, mediaPort);
      const result = await useCase.execute(bizA, mediaA);

      expect(mediaPort.assertTenantMediaAvailable).toHaveBeenCalledWith(bizA, mediaA);
      expect(repository.upsertBusinessLogo).toHaveBeenCalledWith(bizA, mediaA);
      expect(result).toEqual({
        businessId: bizA,
        logoMediaId: mediaA,
        logoUrl: asset.url,
      });
    });

    it('propagates ResourceNotFoundError if media does not belong to tenant or is unavailable', async () => {
      vi.mocked(mediaPort.assertTenantMediaAvailable).mockRejectedValue(
        new ResourceNotFoundError('Media file not found'),
      );

      const useCase = new SetBusinessLogoUseCase(repository, mediaPort);

      await expect(useCase.execute(bizA, mediaB)).rejects.toBeInstanceOf(ResourceNotFoundError);
      expect(repository.upsertBusinessLogo).not.toHaveBeenCalled();
    });

    it('fails closed when mediaPort is not wired', async () => {
      const useCase = new SetBusinessLogoUseCase(repository);

      await expect(useCase.execute(bizA, mediaA)).rejects.toThrow(
        'Security/wiring misconfiguration: mediaPort is required',
      );
      expect(repository.upsertBusinessLogo).not.toHaveBeenCalled();
    });
  });

  describe('RemoveBusinessLogoUseCase', () => {
    it('deletes the logo and returns idempotent null logo fields even when no logo existed', async () => {
      vi.mocked(repository.deleteBusinessLogo).mockResolvedValue(false);

      const useCase = new RemoveBusinessLogoUseCase(repository, mediaPort);
      const result = await useCase.execute(bizA);

      expect(repository.deleteBusinessLogo).toHaveBeenCalledWith(bizA);
      expect(result).toEqual({
        businessId: bizA,
        logoMediaId: null,
        logoUrl: null,
      });
    });

    it('fails closed when mediaPort is not wired', async () => {
      const useCase = new RemoveBusinessLogoUseCase(repository);

      await expect(useCase.execute(bizA)).rejects.toThrow(
        'Security/wiring misconfiguration: mediaPort is required',
      );
      expect(repository.deleteBusinessLogo).not.toHaveBeenCalled();
    });
  });

  describe('Business read/update logo enrichment', () => {
    it('enriches GetBusinessByIdUseCase with resolved logoMediaId and logoUrl', async () => {
      const entity = makeBusiness(bizA, 'Atelier Lumiere');
      const asset = makeAsset(bizA, mediaA);
      vi.mocked(repository.findById).mockResolvedValue(entity);
      vi.mocked(repository.findBusinessLogo).mockResolvedValue(makeMediaRecord(bizA, mediaA));
      vi.mocked(mediaPort.getTenantMediaByIds).mockResolvedValue(new Map([[mediaA, asset]]));

      const useCase = new GetBusinessByIdUseCase(repository, mediaPort);
      const enriched = await useCase.execute(bizA);

      expect(enriched.logoMediaId).toBe(mediaA);
      expect(enriched.logoUrl).toBe(asset.url);
      expect(toBusinessResponse(enriched)).toMatchObject({
        id: bizA,
        name: 'Atelier Lumiere',
        logoMediaId: mediaA,
        logoUrl: asset.url,
      });
    });

    it('returns null logo fields safely on GetBusinessByIdUseCase when mediaPort is omitted', async () => {
      const entity = makeBusiness(bizA, 'Atelier Lumiere');
      vi.mocked(repository.findById).mockResolvedValue(entity);

      const useCase = new GetBusinessByIdUseCase(repository);
      const enriched = await useCase.execute(bizA);

      expect(enriched.logoMediaId).toBeNull();
      expect(enriched.logoUrl).toBeNull();
      expect(repository.findBusinessLogo).not.toHaveBeenCalled();
    });

    it('enriches GetMyBusinessesUseCase in batch for businesses with and without logos', async () => {
      const entityA = makeBusiness(bizA, 'Salon A');
      const entityB = makeBusiness(bizB, 'Salon B');
      const assetA = makeAsset(bizA, mediaA);

      vi.mocked(repository.getUserBusinesses).mockResolvedValue([entityA, entityB]);
      vi.mocked(repository.findBusinessLogosByBusinessIds).mockResolvedValue(
        new Map([[bizA, makeMediaRecord(bizA, mediaA)]]),
      );
      vi.mocked(mediaPort.getTenantMediaByIds).mockResolvedValue(new Map([[mediaA, assetA]]));

      const useCase = new GetMyBusinessesUseCase(repository, mediaPort);
      const results = await useCase.execute('user-1');

      expect(repository.findBusinessLogosByBusinessIds).toHaveBeenCalledWith([bizA, bizB]);
      expect(mediaPort.getTenantMediaByIds).toHaveBeenCalledTimes(1);
      expect(mediaPort.getTenantMediaByIds).toHaveBeenCalledWith(bizA, [mediaA]);
      expect(results[0]).toMatchObject({
        id: bizA,
        logoMediaId: mediaA,
        logoUrl: assetA.url,
      });
      expect(results[1]).toMatchObject({
        id: bizB,
        logoMediaId: null,
        logoUrl: null,
      });
    });

    it('enriches UpdateBusinessUseCase with current resolved logo', async () => {
      const entity = makeBusiness(bizA, 'Renamed Salon');
      const asset = makeAsset(bizA, mediaA);
      vi.mocked(repository.update).mockResolvedValue(entity);
      vi.mocked(repository.findBusinessLogo).mockResolvedValue(makeMediaRecord(bizA, mediaA));
      vi.mocked(mediaPort.getTenantMediaByIds).mockResolvedValue(new Map([[mediaA, asset]]));

      const useCase = new UpdateBusinessUseCase(repository, mediaPort);
      const updated = await useCase.execute(bizA, { name: 'Renamed Salon' });

      expect(updated.logoMediaId).toBe(mediaA);
      expect(updated.logoUrl).toBe(asset.url);
    });
  });
});
