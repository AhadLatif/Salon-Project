import { ConflictError } from '@salon/shared';
import type { BusinessEntity } from '../../domain/entities/business.entity.js';
import type {
  CreateBusinessWithOwnerData,
  IBusinessRepository,
} from '../ports/business-repository.port.js';
import type { IOwnerStaffProvisioner } from '../ports/owner-staff-provisioner.port.js';

export type { IOwnerStaffProvisioner };

/**
 * Creates a new salon business tenant with the creator as the initial Owner.
 * Checks that the business URL slug is unique first, then atomically creates the business,
 * registers the owner membership, and grants full owner permissions in a single transaction,
 * followed by provisioning the owner's operational staff profile.
 */
export class CreateBusinessUseCase {
  constructor(
    private readonly businessRepository: IBusinessRepository,
    private readonly ownerStaffProvisioner?: IOwnerStaffProvisioner,
  ) {}

  async execute(command: CreateBusinessWithOwnerData): Promise<BusinessEntity> {
    // 1. Business rule check: ensure unique business slug before creating
    const existingBusiness = await this.businessRepository.findBySlug(command.business.slug);
    if (existingBusiness) {
      throw new ConflictError('A business with this slug already exists.');
    }

    // 2. Delegate persistence to repository
    const created = await this.businessRepository.createWithOwner(command);

    // 3. Provision default operational staff profile for the Owner
    if (this.ownerStaffProvisioner) {
      await this.ownerStaffProvisioner.ensureOwnerStaffProfile(created.id);
    }

    return created;
  }
}
