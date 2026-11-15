/**
 * Declarative capability policies for Customer / CRM domain workflows.
 */
export const customerAccess = {
  list: { allOf: ['customer.read'] },
  view: { allOf: ['customer.read'] },
  create: { allOf: ['customer.create'] },
  update: { allOf: ['customer.update'] },
  delete: { allOf: ['customer.delete'] },
  addNote: { allOf: ['customer.update'] },
  deleteNote: { allOf: ['customer.delete'] },
  manageTags: { allOf: ['customer.update'] },
} as const;
