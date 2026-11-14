import { z } from '@salon/validation';

export const transferOwnershipSchema = z.object({
  newOwnerMemberId: z.string().uuid({ message: 'A valid member UUID is required' }),
});

export type TransferOwnershipDto = z.infer<typeof transferOwnershipSchema>;
