/**
 * Declarative capability policies for Branches / Locations domain workflows.
 */
export const branchAccess = {
  list: { allOf: ['branch.read'] },
  view: { allOf: ['branch.read'] },
  create: { allOf: ['branch.create'] },
  editBasics: { allOf: ['branch.read', 'branch.update'] },
  delete: { allOf: ['branch.read', 'branch.delete'] },
} as const;
