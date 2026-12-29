import { ConflictError, ForbiddenError, ValidationError } from '@salon/shared';
import type { BusinessCustomerEntity } from '../../domain/entities/customer.entity.js';
import type { ICustomerRepository } from '../ports/customer-repository.port.js';
import type { IVerifiedEmailOwner } from '../ports/verified-email-owner.port.js';

export interface GetOrCreateCustomerInput {
  businessId: string;
  userId?: string | null | undefined;
  firstName: string;
  lastName?: string | null | undefined;
  email?: string | null | undefined;
  phoneNumber?: string | null | undefined;
}

/**
 * Result of `GetOrCreateCustomerForUserUseCase.execute`.
 *
 * `created` is `true` ONLY when this call fell through and inserted a brand-new
 * profile. Every other path (existing profile found, email-based claim, or the
 * M-06 concurrent-insert re-read) returns `created: false`, because those rows
 * were not minted by this request and must never be compensated away.
 *
 * The marketplace booking flow uses `created` to decide whether to run a
 * compensating `deleteOrphan` when the subsequent atomic reservation fails.
 */
export interface GetOrCreateCustomerResult {
  customer: BusinessCustomerEntity;
  created: boolean;
}

/**
 * Dedicated use case for marketplace & booking engine onboarding.
 * Ensures a customer profile exists for the user in the target salon tenant.
 *
 * OWNERSHIP GUARD (DECISION-010 / The Fresha Model):
 * 1. Verified email matching claims unlinked walk-in profiles via atomic CAS.
 * 2. Unverified phone numbers NEVER auto-claim profiles or lock users out;
 *    they fall through to create a new, isolated customer record.
 * 3. We NEVER return another user's linked profile to prevent CRM data leaks.
 */
export class GetOrCreateCustomerForUserUseCase {
  constructor(
    private readonly customerRepository: ICustomerRepository,
    private readonly verifiedEmailOwner: IVerifiedEmailOwner,
  ) {}

  async execute(input: GetOrCreateCustomerInput): Promise<GetOrCreateCustomerResult> {
    const trimmedEmail = input.email ? input.email.trim().toLowerCase() : null;
    const trimmedPhone = input.phoneNumber ? input.phoneNumber.trim() : null;

    if (!input.userId && !trimmedEmail && !trimmedPhone) {
      throw new ValidationError(
        'At least one contact method (email or phone number) is required for online booking',
      );
    }

    // 1. Check if user already has a linked customer profile in this business
    if (input.userId) {
      const existingUserCustomer = await this.customerRepository.findByUserId(
        input.businessId,
        input.userId,
      );
      if (existingUserCustomer) {
        return { customer: existingUserCustomer, created: false };
      }
    }

    // 2. Check if a profile exists by verified email
    if (trimmedEmail) {
      const existingByEmail = await this.customerRepository.findByEmail(
        input.businessId,
        trimmedEmail,
      );
      if (existingByEmail) {
        const resolved = await this.resolveExistingEmailProfile(
          input.businessId,
          existingByEmail,
          trimmedEmail,
          input.userId,
        );
        return { customer: resolved, created: false };
      }
    }

    // 3. Fall through: create a new customer record tied to this user.
    // Unverified phone numbers never claim existing walk-in records.
    try {
      const customer = await this.customerRepository.create({
        businessId: input.businessId,
        userId: input.userId ?? null,
        firstName: input.firstName.trim(),
        lastName: input.lastName ? input.lastName.trim() : null,
        email: trimmedEmail,
        phoneNumber: trimmedPhone,
      });
      // Only this path mints a row this request owns — flagged for the caller so
      // it can compensate (deleteOrphan) if the downstream reservation fails.
      return { customer, created: true };
    } catch (error) {
      // M-06: two concurrent first-time bookings read `findByUserId` -> null and
      // both `INSERT`, so the loser hits `uq_bus_customers_user`. A read-after-
      // failed-write re-fetch returns the winner's row instead of a raw
      // Postgres error surfacing as an HTTP 500. (A null userId can never
      // collide on the tenant-scoped `(business_id, user_id)` unique index, so
      // this guard only applies to authenticated users.)
      if (typeof input.userId === 'string') {
        const raced = await this.customerRepository.findByUserId(input.businessId, input.userId);
        if (raced) {
          // The winner minted this row, not us — do NOT compensate it away.
          return { customer: raced, created: false };
        }
      }
      throw error;
    }
  }

  /**
   * Resolves an existing profile matched by verified email.
   */
  private async resolveExistingEmailProfile(
    businessId: string,
    existing: BusinessCustomerEntity,
    email: string,
    userId?: string | null,
  ): Promise<BusinessCustomerEntity> {
    // Another user already owns this customer profile in this salon
    if (existing.userId && existing.userId !== userId) {
      throw new ConflictError('This customer profile is already linked to another account');
    }

    // Already linked to this user, or guest caller requesting unlinked walk-in
    if (!userId || existing.userId === userId) {
      return existing;
    }

    if (!(await this.verifiedEmailOwner.ownsVerifiedEmail(userId, email))) {
      throw new ForbiddenError('Verify your account email before continuing with this booking.', {
        email: 'Email verification required',
      });
    }

    // Unlinked walk-in profile: atomically claim for the verified owner (CAS).
    const claimed = await this.customerRepository.claimForUser(businessId, existing.id, userId);
    if (claimed) {
      return claimed;
    }

    // CAS failed due to concurrent claim: reload and check if this user won
    const reloaded = await this.customerRepository.findById(businessId, existing.id);
    if (reloaded?.userId === userId) {
      return reloaded;
    }

    throw new ConflictError('This customer profile is already linked to another account');
  }

  /**
   * Compensating delete for the M-01 residual race: when a marketplace booking
   * provisions a customer via `execute` (with `created: true`) and the atomic
   * appointment reservation then fails, this removes the now-orphaned row so a
   * failed booking leaves zero CRM mutation.
   *
   * SAFETY: only ever call this for a row this request just created (`created:
   * true`). Never for a found/claimed/raced profile. The underlying delete is
   * tenant-scoped and FK-protected — if a concurrent booking already claimed the
   * customer, the `ON DELETE RESTRICT` foreign key blocks the delete and the row
   * is preserved (returns `false`), so this can never corrupt a real booking.
   *
   * @returns `true` if an orphan row was deleted, `false` if nothing was removed.
   */
  async deleteProvisionedOrphan(businessId: string, customerId: string): Promise<boolean> {
    return this.customerRepository.deleteOrphan(businessId, customerId);
  }
}
