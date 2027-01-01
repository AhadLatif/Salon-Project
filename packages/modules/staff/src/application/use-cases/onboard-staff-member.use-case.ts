import { ConflictError } from '@salon/shared';
import type { StaffMemberEntity } from '../../domain/entities/staff-member.entity.js';
import type { IStaffMediaPort } from '../ports/staff-media.port.js';
import type { IStaffOnboardingPort } from '../ports/staff-onboarding.port.js';
import type { IStaffRepository } from '../ports/staff-repository.port.js';
import type { EnrichedStaffMember } from '../presenters/staff-member.presenter.js';

export interface OnboardStaffMemberInput {
  businessId: string;
  displayName?: string;
  firstName: string;
  lastName: string;
  /** Email for login access. `null` = schedule-only (Fresha "Schedule only" profile). */
  email?: string | null;
  /** Permission role assigned to the business member. If omitted, resolves/creates default role. */
  roleId?: string | null;
  jobTitle?: string | null;
  biography?: string | null;
  avatarMediaId?: string | null;
  employmentType?: 'full_time' | 'part_time' | 'contractor';
  hireDate?: string | null;
  excludeFromAutoAssignment?: boolean;
  languages?: string[] | null;
  socialLinks?: Record<string, string> | null;
}

export interface OnboardStaffMemberResult {
  staff: EnrichedStaffMember;
}

/**
 * Onboards a new team member using Fresha's two-mode workflow:
 * - Schedule-only (`email` omitted/`null`): provisions a calendar-only profile with zero login access.
 * - Invited (`email` provided): provisions user + `'invited'` workspace membership + staff profile,
 *   persists a hashed 7-day invitation token, and dispatches the invitation email.
 *
 * Cross-module user/membership operations run strictly through `IStaffOnboardingPort` so
 * `@salon/staff` never imports `@salon/identity` or queries foreign tables directly.
 */
export class OnboardStaffMemberUseCase {
  constructor(
    private readonly staffRepository: IStaffRepository,
    private readonly staffOnboardingPort: IStaffOnboardingPort,
    private readonly staffMediaPort?: IStaffMediaPort,
  ) {}

  async execute(input: OnboardStaffMemberInput): Promise<OnboardStaffMemberResult> {
    let avatarUrl: string | null = null;
    if (typeof input.avatarMediaId === 'string') {
      if (!this.staffMediaPort) {
        throw new Error(
          'Security/wiring misconfiguration: mediaPort is required to validate staff avatarMediaId.',
        );
      }
      const avatarMedia = await this.staffMediaPort.assertTenantMediaAvailable(
        input.businessId,
        input.avatarMediaId,
      );
      avatarUrl = avatarMedia.url;
    }

    const normalizedEmail = input.email?.trim().toLowerCase() || null;
    const firstName = input.firstName.trim() || 'Team';
    const lastName = input.lastName.trim() || 'Member';
    const displayName = (input.displayName?.trim() || `${firstName} ${lastName}`).trim();

    const provisioned = await this.staffOnboardingPort.provisionStaffMembership({
      businessId: input.businessId,
      firstName,
      lastName,
      displayName,
      email: normalizedEmail,
      roleId: input.roleId ?? null,
    });

    let staff: StaffMemberEntity;
    try {
      const existingProfile = this.staffRepository.findAnyByBusinessMemberId
        ? await this.staffRepository.findAnyByBusinessMemberId(
            input.businessId,
            provisioned.businessMemberId,
          )
        : null;

      if (existingProfile) {
        if (existingProfile.status === 'active') {
          throw new ConflictError(
            'A team member with this email address already exists in this business.',
          );
        }

        if (existingProfile.status === 'inactive') {
          throw new ConflictError(
            'A team member with this email address is currently archived. You can reactivate them from the Archived team members list.',
          );
        }

        // Re-hire / reactivate previously terminated staff profile for this member
        const reactivated = await this.staffRepository.update(
          input.businessId,
          existingProfile.id,
          {
            displayName,
            jobTitle: input.jobTitle ?? null,
            biography: input.biography ?? null,
            avatarMediaId: input.avatarMediaId ?? null,
            employmentType: input.employmentType ?? 'full_time',
            hireDate: input.hireDate ?? null,
            excludeFromAutoAssignment: input.excludeFromAutoAssignment ?? false,
            languages: input.languages ?? null,
            socialLinks: input.socialLinks ?? null,
            status: 'active',
          },
        );
        if (!reactivated) {
          throw new Error('Failed to reactivate terminated staff profile.');
        }
        staff = reactivated;
      } else {
        staff = await this.staffRepository.create({
          businessId: input.businessId,
          businessMemberId: provisioned.businessMemberId,
          displayName,
          jobTitle: input.jobTitle ?? null,
          biography: input.biography ?? null,
          avatarMediaId: input.avatarMediaId ?? null,
          employmentType: input.employmentType ?? 'full_time',
          hireDate: input.hireDate ?? null,
          excludeFromAutoAssignment: input.excludeFromAutoAssignment ?? false,
          languages: input.languages ?? null,
          socialLinks: input.socialLinks ?? null,
        });
      }
    } catch (error) {
      await this.staffOnboardingPort.rollbackProvisionedMembership(provisioned);
      throw error;
    }

    if (provisioned.shouldSendInvitation && provisioned.email) {
      try {
        await this.staffOnboardingPort.dispatchInvitationForProvisionedMember({
          businessId: provisioned.businessId,
          businessName: provisioned.businessName,
          businessMemberId: provisioned.businessMemberId,
          userId: provisioned.userId,
          toEmail: provisioned.email,
          firstName,
          lastName,
          inviteeName: displayName,
          roleId: provisioned.roleId,
          roleName: provisioned.roleName,
        });
      } catch (err) {
        // Consistent with RegisterUserUseCase: external SMTP outages do not destroy
        // the newly created staff profile; the owner can re-dispatch via resend-invite.
        console.warn('[OnboardStaffMemberUseCase] Failed to dispatch invitation email:', err);
      }
    }

    return {
      staff: {
        ...staff,
        avatarUrl,
        access: {
          email: provisioned.email,
          invitationStatus: provisioned.invitationStatus,
          roleId: provisioned.roleId,
          roleName: provisioned.roleName,
        },
      },
    };
  }
}
