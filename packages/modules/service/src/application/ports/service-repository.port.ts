import type { ServiceEntity } from '../../domain/entities/service.entity.js';
import type {
  ServiceMediaEntity,
  ServiceMediaPurpose,
} from '../../domain/entities/service-media.entity.js';

export interface AttachServiceMediaData {
  mediaFileId: string;
  purpose: ServiceMediaPurpose;
  sortOrder: number;
  isPrimary: boolean;
}

export interface ReorderServiceMediaItemData {
  mediaFileId: string;
  purpose?: ServiceMediaPurpose | undefined;
  sortOrder: number;
  isPrimary: boolean;
}

export interface CreateServiceData {
  businessId: string;
  categoryId: string;
  name: string;
  description?: string | null | undefined;
  defaultPrice: string;
  defaultDurationMinutes: number;
  bufferBeforeMinutes?: number | undefined;
  bufferAfterMinutes?: number | undefined;
  color?: string | null | undefined;
  isBookable?: boolean | undefined;
}

export interface UpdateServiceData {
  categoryId?: string | undefined;
  name?: string | undefined;
  description?: string | null | undefined;
  defaultPrice?: string | undefined;
  defaultDurationMinutes?: number | undefined;
  bufferBeforeMinutes?: number | undefined;
  bufferAfterMinutes?: number | undefined;
  color?: string | null | undefined;
  isBookable?: boolean | undefined;
  isActive?: boolean | undefined;
}

export interface IServiceRepository {
  create(data: CreateServiceData): Promise<ServiceEntity>;

  findById(
    businessId: string,
    serviceId: string,
    options?: { includeInactive?: boolean },
  ): Promise<ServiceEntity | null>;

  findByIds(
    businessId: string,
    serviceIds: string[],
    options?: { includeInactive?: boolean },
  ): Promise<ServiceEntity[]>;

  findAllByBusinessId(
    businessId: string,
    options?: { categoryId?: string; includeInactive?: boolean; branchId?: string },
  ): Promise<ServiceEntity[]>;

  update(
    businessId: string,
    serviceId: string,
    data: UpdateServiceData,
  ): Promise<ServiceEntity | null>;

  deactivate(businessId: string, serviceId: string): Promise<boolean>;

  // --- Validations ---
  isServiceInBusiness(businessId: string, serviceId: string): Promise<boolean>;

  // --- Branch Assignments ---

  /**
   * Assigns a service to a branch.
   * Must ensure both service and branch belong to the same business.
   */
  assignToBranch(
    businessId: string,
    serviceId: string,
    branchId: string,
    isBookable?: boolean,
  ): Promise<boolean>;

  unassignFromBranch(businessId: string, serviceId: string, branchId: string): Promise<boolean>;

  /**
   * Returns a list of branch IDs where this service is assigned.
   */
  getBranchAssignments(
    businessId: string,
    serviceId: string,
  ): Promise<{ branchId: string; isBookable: boolean }[]>;

  /**
   * Verifies that a service is assigned to a branch and marked bookable.
   */
  isServiceBookableAtBranch(
    businessId: string,
    serviceId: string,
    branchId: string,
  ): Promise<boolean>;

  // --- Service Media (service_media) ---

  listServiceMedia(businessId: string, serviceId: string): Promise<ServiceMediaEntity[]>;

  countServiceMedia(businessId: string, serviceId: string): Promise<number>;

  attachServiceMedia(
    businessId: string,
    serviceId: string,
    input: AttachServiceMediaData,
  ): Promise<ServiceMediaEntity>;

  reorderServiceMedia(
    businessId: string,
    serviceId: string,
    items: ReorderServiceMediaItemData[],
  ): Promise<ServiceMediaEntity[]>;

  detachServiceMedia(businessId: string, serviceId: string, mediaFileId: string): Promise<boolean>;
}
