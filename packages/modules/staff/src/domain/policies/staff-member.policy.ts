import { ValidationError } from '@salon/shared';
import type { StaffMemberValidationInput } from '../entities/staff-member.entity.js';

/**
 * Validates staff profile rules before saving to the database.
 * Ensures the staff profile is linked to a business member and has a valid display name
 * within length limits so booking screens and calendars render properly.
 */
export function assertValidStaffMember(staff: StaffMemberValidationInput): void {
  if (!staff.businessId) {
    throw new ValidationError(
      'Staff member must belong to a business tenant (businessId is required).',
      {
        businessId: 'Required',
      },
    );
  }
  if (!staff.businessMemberId) {
    throw new ValidationError(
      'Staff member must link to a business member (businessMemberId is required).',
      {
        businessMemberId: 'Required',
      },
    );
  }
  if (!staff.displayName || staff.displayName.trim().length === 0) {
    throw new ValidationError('Staff display name cannot be empty.', {
      displayName: 'Cannot be empty',
    });
  }
  if (staff.displayName.length > 200) {
    throw new ValidationError('Staff display name cannot exceed 200 characters.', {
      displayName: 'Too long',
    });
  }
  if (staff.jobTitle && staff.jobTitle.length > 100) {
    throw new ValidationError('Job title cannot exceed 100 characters.', {
      jobTitle: 'Too long',
    });
  }
  if (staff.biography && staff.biography.length > 2000) {
    throw new ValidationError('Biography cannot exceed 2000 characters.', {
      biography: 'Too long',
    });
  }
}
