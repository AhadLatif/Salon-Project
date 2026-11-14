/**
 * Declarative capability policies for Staff & Team domain workflows.
 */
export const staffAccess = {
  list: { allOf: ['staff.read'] },
  invite: { allOf: ['staff.invite'] },
  editBasics: { allOf: ['staff.read', 'staff.update'] },
  delete: { allOf: ['staff.delete'] },
  manageRoles: { allOf: ['business.roles.manage'] },
  manageWages: { allOf: ['staff.update', 'business.roles.manage'] },
} as const;
