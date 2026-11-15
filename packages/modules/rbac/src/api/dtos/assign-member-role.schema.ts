import { z } from '@salon/validation';

export const assignMemberRoleSchema = z.object({
  roleId: z.string().uuid({ message: 'A valid role UUID is required' }),
});

export type AssignMemberRoleDto = z.infer<typeof assignMemberRoleSchema>;
