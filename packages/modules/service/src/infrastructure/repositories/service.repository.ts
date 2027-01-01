import { branchServices, type db, serviceMedia, services } from '@salon/database';
import { handleUniqueConstraint } from '@salon/shared';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import type {
  AttachServiceMediaData,
  CreateServiceData,
  IServiceRepository,
  ReorderServiceMediaItemData,
  UpdateServiceData,
} from '../../application/ports/service-repository.port.js';
import type { ServiceEntity } from '../../domain/entities/service.entity.js';
import type {
  ServiceMediaEntity,
  ServiceMediaPurpose,
} from '../../domain/entities/service-media.entity.js';
import { assertValidService } from '../../domain/policies/service.policy.js';

export class ServiceRepository implements IServiceRepository {
  constructor(private readonly database: typeof db) {}

  private toDomainEntity(row: typeof services.$inferSelect): ServiceEntity {
    // Validates domain rules on the database row to ensure bad pricing or durations never reach the app
    assertValidService(row);
    return row;
  }

  async create(data: CreateServiceData): Promise<ServiceEntity> {
    try {
      const [newService] = await this.database
        .insert(services)
        .values({
          businessId: data.businessId,
          categoryId: data.categoryId,
          name: data.name,
          description: data.description ?? null,
          defaultPrice: data.defaultPrice,
          defaultDurationMinutes: data.defaultDurationMinutes,
          bufferBeforeMinutes: data.bufferBeforeMinutes ?? 0,
          bufferAfterMinutes: data.bufferAfterMinutes ?? 0,
          color: data.color ?? null,
          isBookable: data.isBookable ?? true,
        })
        .returning();

      if (!newService) {
        throw new Error('Failed to insert service record.');
      }

      return this.toDomainEntity(newService);
    } catch (error: unknown) {
      handleUniqueConstraint(error, {
        uq_services_business_name: 'A service with this name already exists in your business.',
        services_business_id_name_unique:
          'A service with this name already exists in your business.',
      });
    }
  }

  async findById(
    businessId: string,
    serviceId: string,
    options?: { includeInactive?: boolean },
  ): Promise<ServiceEntity | null> {
    const filters = [eq(services.id, serviceId), eq(services.businessId, businessId)];

    if (!options?.includeInactive) {
      filters.push(eq(services.isActive, true));
    }

    const row = await this.database.query.services.findFirst({
      where: and(...filters),
    });

    if (!row) return null;

    return this.toDomainEntity(row);
  }

  async findByIds(
    businessId: string,
    serviceIds: string[],
    options?: { includeInactive?: boolean },
  ): Promise<ServiceEntity[]> {
    if (serviceIds.length === 0) return [];

    const filters = [inArray(services.id, serviceIds), eq(services.businessId, businessId)];

    if (!options?.includeInactive) {
      filters.push(eq(services.isActive, true));
    }

    const rows = await this.database.query.services.findMany({
      where: and(...filters),
    });

    return rows.map((row) => this.toDomainEntity(row));
  }

  async findAllByBusinessId(
    businessId: string,
    options?: { categoryId?: string; includeInactive?: boolean; branchId?: string },
  ): Promise<ServiceEntity[]> {
    const filters = [eq(services.businessId, businessId)];

    if (options?.categoryId) {
      filters.push(eq(services.categoryId, options.categoryId));
    }

    if (!options?.includeInactive) {
      filters.push(eq(services.isActive, true));
    }

    const serviceRows = await this.database.query.services.findMany({
      where: and(...filters),
      orderBy: (s, { asc }) => [asc(s.name)],
    });

    if (!options?.branchId || serviceRows.length === 0) {
      return serviceRows.map((row) => this.toDomainEntity(row));
    }

    const branchRows = await this.database.query.branchServices.findMany({
      where: eq(branchServices.businessId, businessId),
      columns: { serviceId: true, branchId: true, isBookable: true },
    });

    const assignmentsByService = new Map<string, { branchId: string; isBookable: boolean }[]>();
    for (const row of branchRows) {
      const list = assignmentsByService.get(row.serviceId) ?? [];
      list.push({ branchId: row.branchId, isBookable: row.isBookable });
      assignmentsByService.set(row.serviceId, list);
    }

    const targetBranchId = options.branchId;
    return serviceRows
      .filter((row) => {
        const assignments = assignmentsByService.get(row.id);
        // Unscoped catalog service (0 explicit branch assignments across the business)
        // is available across all locations when marked bookable.
        if (!assignments || assignments.length === 0) {
          return row.isBookable;
        }
        const match = assignments.find((a) => a.branchId === targetBranchId);
        return Boolean(match?.isBookable);
      })
      .map((row) => this.toDomainEntity(row));
  }

  async update(
    businessId: string,
    serviceId: string,
    data: UpdateServiceData,
  ): Promise<ServiceEntity | null> {
    try {
      const [updatedService] = await this.database
        .update(services)
        .set({
          ...data,
          updatedAt: new Date(),
        })
        .where(and(eq(services.id, serviceId), eq(services.businessId, businessId)))
        .returning();

      if (!updatedService) return null;

      return this.toDomainEntity(updatedService);
    } catch (error: unknown) {
      handleUniqueConstraint(error, {
        uq_services_business_name: 'A service with this name already exists in your business.',
        services_business_id_name_unique:
          'A service with this name already exists in your business.',
      });
    }
  }

  async deactivate(businessId: string, serviceId: string): Promise<boolean> {
    const [deactivated] = await this.database
      .update(services)
      .set({ isActive: false, updatedAt: new Date() })
      .where(and(eq(services.id, serviceId), eq(services.businessId, businessId)))
      .returning({ id: services.id });

    return Boolean(deactivated);
  }

  /**
   * Validates that a service exists, belongs to the business tenant, and is active.
   * Used for cross-module validation (e.g. Staff assigning services to staff members).
   */
  async isServiceInBusiness(businessId: string, serviceId: string): Promise<boolean> {
    const service = await this.database.query.services.findFirst({
      where: and(
        eq(services.id, serviceId),
        eq(services.businessId, businessId),
        eq(services.isActive, true),
      ),
      columns: { id: true },
    });
    return Boolean(service);
  }

  /**
   * Assigns a service to a branch idempotently using `ON CONFLICT DO NOTHING`.
   *
   * Database Invariant:
   * The composite primary key `(branch_id, service_id)` ensures a service can only be mapped
   * to a branch once. If the mapping already exists, `.onConflictDoNothing()` avoids throwing
   * a collision error and returns `false` (0 inserted rows).
   */
  async assignToBranch(
    businessId: string,
    serviceId: string,
    branchId: string,
    isBookable?: boolean,
  ): Promise<boolean> {
    const [inserted] = await this.database

      .insert(branchServices)
      .values({
        businessId,
        serviceId,
        branchId,
        isBookable: isBookable ?? true,
      })
      .onConflictDoNothing({
        target: [branchServices.branchId, branchServices.serviceId],
      })
      .returning({ id: branchServices.id });

    return Boolean(inserted);
  }

  async unassignFromBranch(
    businessId: string,
    serviceId: string,
    branchId: string,
  ): Promise<boolean> {
    const [deleted] = await this.database
      .delete(branchServices)
      .where(
        and(
          eq(branchServices.businessId, businessId),
          eq(branchServices.serviceId, serviceId),
          eq(branchServices.branchId, branchId),
        ),
      )
      .returning({ id: branchServices.id });

    return Boolean(deleted);
  }

  async getBranchAssignments(
    businessId: string,
    serviceId: string,
  ): Promise<{ branchId: string; isBookable: boolean }[]> {
    const assignments = await this.database.query.branchServices.findMany({
      where: and(
        eq(branchServices.businessId, businessId),
        eq(branchServices.serviceId, serviceId),
      ),
    });

    return assignments.map((a) => ({ branchId: a.branchId, isBookable: a.isBookable }));
  }

  async isServiceBookableAtBranch(
    businessId: string,
    serviceId: string,
    branchId: string,
  ): Promise<boolean> {
    const assignment = await this.database.query.branchServices.findFirst({
      where: and(
        eq(branchServices.businessId, businessId),
        eq(branchServices.serviceId, serviceId),
        eq(branchServices.branchId, branchId),
      ),
    });

    if (assignment) {
      return assignment.isBookable;
    }

    // Check if the service has any explicit branch restrictions recorded in this business.
    const anyBranchAssignment = await this.database.query.branchServices.findFirst({
      where: and(
        eq(branchServices.businessId, businessId),
        eq(branchServices.serviceId, serviceId),
      ),
      columns: { id: true },
    });

    if (anyBranchAssignment) {
      return false;
    }

    // If no explicit branch restrictions are recorded for this service, fall back to
    // the catalog service's own active + bookable flags.
    const service = await this.database.query.services.findFirst({
      where: and(
        eq(services.id, serviceId),
        eq(services.businessId, businessId),
        eq(services.isActive, true),
        eq(services.isBookable, true),
      ),
      columns: { id: true },
    });

    return Boolean(service);
  }

  // --- Service Media (service_media) ---

  private toServiceMediaEntity(row: typeof serviceMedia.$inferSelect): ServiceMediaEntity {
    return {
      businessId: row.businessId,
      serviceId: row.serviceId,
      mediaFileId: row.mediaFileId,
      purpose: row.purpose,
      sortOrder: row.sortOrder ?? 0,
      isPrimary: row.isPrimary,
    };
  }

  async listServiceMedia(businessId: string, serviceId: string): Promise<ServiceMediaEntity[]> {
    const rows = await this.database
      .select()
      .from(serviceMedia)
      .where(and(eq(serviceMedia.businessId, businessId), eq(serviceMedia.serviceId, serviceId)))
      .orderBy(
        desc(serviceMedia.isPrimary),
        asc(serviceMedia.sortOrder),
        asc(serviceMedia.mediaFileId),
      );

    return rows.map((row) => this.toServiceMediaEntity(row));
  }

  async countServiceMedia(businessId: string, serviceId: string): Promise<number> {
    const [row] = await this.database
      .select({ count: sql<number>`count(*)::int` })
      .from(serviceMedia)
      .where(and(eq(serviceMedia.businessId, businessId), eq(serviceMedia.serviceId, serviceId)));

    return row?.count ?? 0;
  }

  async attachServiceMedia(
    businessId: string,
    serviceId: string,
    input: AttachServiceMediaData,
  ): Promise<ServiceMediaEntity> {
    try {
      return await this.database.transaction(async (tx) => {
        if (input.isPrimary) {
          await tx
            .update(serviceMedia)
            .set({ isPrimary: false })
            .where(
              and(
                eq(serviceMedia.businessId, businessId),
                eq(serviceMedia.serviceId, serviceId),
                eq(serviceMedia.isPrimary, true),
              ),
            );
        }

        const [inserted] = await tx
          .insert(serviceMedia)
          .values({
            businessId,
            serviceId,
            mediaFileId: input.mediaFileId,
            purpose: input.purpose,
            sortOrder: input.sortOrder,
            isPrimary: input.isPrimary,
          })
          .returning();

        if (!inserted) {
          throw new Error('Failed to attach service media record.');
        }

        return this.toServiceMediaEntity(inserted);
      });
    } catch (error: unknown) {
      handleUniqueConstraint(
        error,
        {
          uq_service_media_primary:
            'Another primary image was concurrently set for this service. Please retry.',
          service_media_pkey: 'This media file is already attached to the service.',
          service_media: 'This media file is already attached to the service.',
        },
        'This media file is already attached to the service.',
      );
    }
  }

  async reorderServiceMedia(
    businessId: string,
    serviceId: string,
    items: ReorderServiceMediaItemData[],
  ): Promise<ServiceMediaEntity[]> {
    return await this.database.transaction(async (tx) => {
      // Clear any existing primary flag first so the partial unique index
      // `uq_service_media_primary` never transiently collides while swapping primary.
      await tx
        .update(serviceMedia)
        .set({ isPrimary: false })
        .where(
          and(
            eq(serviceMedia.businessId, businessId),
            eq(serviceMedia.serviceId, serviceId),
            eq(serviceMedia.isPrimary, true),
          ),
        );

      for (const item of items) {
        const updatePayload: {
          sortOrder: number;
          isPrimary: boolean;
          purpose?: ServiceMediaPurpose;
        } = {
          sortOrder: item.sortOrder,
          isPrimary: item.isPrimary,
        };
        if (item.purpose !== undefined) {
          updatePayload.purpose = item.purpose;
        }

        await tx
          .update(serviceMedia)
          .set(updatePayload)
          .where(
            and(
              eq(serviceMedia.businessId, businessId),
              eq(serviceMedia.serviceId, serviceId),
              eq(serviceMedia.mediaFileId, item.mediaFileId),
            ),
          );
      }

      const rows = await tx
        .select()
        .from(serviceMedia)
        .where(and(eq(serviceMedia.businessId, businessId), eq(serviceMedia.serviceId, serviceId)))
        .orderBy(
          desc(serviceMedia.isPrimary),
          asc(serviceMedia.sortOrder),
          asc(serviceMedia.mediaFileId),
        );

      return rows.map((row) => this.toServiceMediaEntity(row));
    });
  }

  async detachServiceMedia(
    businessId: string,
    serviceId: string,
    mediaFileId: string,
  ): Promise<boolean> {
    const [deleted] = await this.database
      .delete(serviceMedia)
      .where(
        and(
          eq(serviceMedia.businessId, businessId),
          eq(serviceMedia.serviceId, serviceId),
          eq(serviceMedia.mediaFileId, mediaFileId),
        ),
      )
      .returning({ mediaFileId: serviceMedia.mediaFileId });

    return Boolean(deleted);
  }
}
