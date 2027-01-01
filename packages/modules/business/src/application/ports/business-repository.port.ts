import type { BusinessEntity } from '../../domain/entities/business.entity.js';
import type { BusinessMediaEntity } from '../../domain/entities/business-media.entity.js';

export interface CreateBusinessWithOwnerData {
  ownerUserId: string;
  business: {
    name: string;
    slug: string;
    email: string;
    phoneNumber: string;
    description?: string | null;
    socialLinks?: Record<string, string> | null;
  };
}

export interface UpdateBusinessData {
  name?: string | undefined;
  description?: string | null | undefined;
  email?: string | undefined;
  phoneNumber?: string | undefined;
  isPublished?: boolean | undefined;
  socialLinks?: Record<string, string> | null | undefined;
}

export type BusinessMemberStatus = 'active' | 'invited' | 'schedule_only';

export interface BusinessMemberAccessRecord {
  id: string;
  userId: string | null;
  invitedEmail: string | null;
  roleId: string;
  roleName: string;
  status: BusinessMemberStatus;
}

export interface IBusinessRepository {
  findById(id: string): Promise<BusinessEntity | null>;

  findBySlug(slug: string): Promise<BusinessEntity | null>;

  /**
   * Tenant existence probe for cross-module validators.
   *
   * Answers "does this business exist", NOT "is this business usable" — see the implementation for
   * why that distinction is deliberate rather than an oversight.
   */
  exists(id: string): Promise<boolean>;

  /**
   * The user id holding the system `Owner` role, or `null` when the tenant has no owner member.
   *
   * Deliberately kept OUT of `BusinessEntity`: ownership is derived from `business_members` +
   * `business_roles`, so resolving it costs an extra join. As an entity prop it taxed every read
   * (including the tenant middleware's `findById`); as an explicit method, callers pay on demand.
   */
  getOwnerUserId(businessId: string): Promise<string | null>;

  findOwnerBusinessMember?(
    businessId: string,
  ): Promise<{ memberId: string; userId: string } | null>;

  getMembership(
    userId: string,
    businessId: string,
  ): Promise<{ memberId: string; roleId: string } | null>;

  getUserBusinesses(userId: string): Promise<BusinessEntity[]>;

  createWithOwner(data: CreateBusinessWithOwnerData): Promise<BusinessEntity>;

  update(id: string, data: UpdateBusinessData): Promise<BusinessEntity | null>;

  isBusinessMemberInBusiness(businessId: string, businessMemberId: string): Promise<boolean>;

  isSoleOwner(businessId: string, businessMemberId: string): Promise<boolean>;

  resolveOrCreateStaffRole?(
    businessId: string,
    requestedRoleId?: string | null,
  ): Promise<{ roleId: string; roleName: string }>;

  findBusinessMemberByUserId?(
    businessId: string,
    userId: string,
  ): Promise<BusinessMemberAccessRecord | null>;

  findBusinessMemberByInvitedEmail?(
    businessId: string,
    email: string,
  ): Promise<BusinessMemberAccessRecord | null>;

  findBusinessMemberById?(
    businessId: string,
    memberId: string,
  ): Promise<BusinessMemberAccessRecord | null>;

  findBusinessMembersByIds?(
    businessId: string,
    memberIds: string[],
  ): Promise<BusinessMemberAccessRecord[]>;

  createBusinessMemberWithStatus?(data: {
    businessId: string;
    userId: string | null;
    invitedEmail?: string | null | undefined;
    roleId: string;
    status: BusinessMemberStatus;
  }): Promise<{
    id: string;
    userId: string | null;
    invitedEmail: string | null;
    roleId: string;
    status: BusinessMemberStatus;
  }>;

  updateBusinessMemberOnboarding?(data: {
    businessId: string;
    memberId: string;
    userId?: string | null | undefined;
    invitedEmail?: string | null | undefined;
    roleId?: string | undefined;
    status?: BusinessMemberStatus | undefined;
    joinedAt?: Date | undefined;
  }): Promise<boolean>;

  deleteBusinessMemberById?(businessId: string, memberId: string): Promise<void>;

  upsertBusinessLogo(businessId: string, mediaFileId: string): Promise<BusinessMediaEntity>;

  deleteBusinessLogo(businessId: string): Promise<boolean>;

  findBusinessLogo(businessId: string): Promise<BusinessMediaEntity | null>;

  findBusinessLogosByBusinessIds(businessIds: string[]): Promise<Map<string, BusinessMediaEntity>>;
}
