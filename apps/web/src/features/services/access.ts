/**
 * Declarative capability policies for Services domain workflows.
 */
export const serviceAccess = {
  list: { allOf: ['service.read'] },
  create: { allOf: ['service.create'] },
  editBasics: { allOf: ['service.read', 'service.update'] },
  delete: { allOf: ['service.read', 'service.delete'] },
  assignTeam: { allOf: ['service.read', 'staff.read', 'staff.update'] },
} as const;
