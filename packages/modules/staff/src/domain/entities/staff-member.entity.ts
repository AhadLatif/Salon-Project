export type StaffStatus = 'active' | 'inactive' | 'terminated';
export type EmploymentType = 'full_time' | 'part_time' | 'contractor';

/**
 * The core staff profile fields checked by validation rules before saving.
 * Omits database-generated fields (id, timestamps) so new staff profiles can be validated
 * before hitting the database.
 */
export interface StaffMemberValidationInput {
  businessId: string;
  businessMemberId: string;
  displayName: string;
  jobTitle: string | null;
  biography: string | null;
}

/**
 * Represents a staff member's working profile (stylist, barber, receptionist).
 * Maps 1:1 to the `staff_members` table and links to their RBAC membership via `businessMemberId`.
 */
export interface StaffMemberEntity {
  id: string;
  businessId: string;
  businessMemberId: string;
  status: StaffStatus;
  displayName: string;
  jobTitle: string | null;
  biography: string | null;
  avatarMediaId: string | null;
  employmentType: EmploymentType;
  hireDate: string | null;
  excludeFromAutoAssignment: boolean;
  languages: string[] | null;
  socialLinks: Record<string, string> | null;
  createdAt: Date;
  updatedAt: Date;
}
