import { z } from '@salon/validation';

export const updateRolePermissionsSchema = z.object({
  name: z.string().trim().min(1).max(50).optional(),
  description: z.string().trim().max(255).nullish(),
  permissions: z.array(z.string().trim()),
});

export type UpdateRolePermissionsDto = z.infer<typeof updateRolePermissionsSchema>;
