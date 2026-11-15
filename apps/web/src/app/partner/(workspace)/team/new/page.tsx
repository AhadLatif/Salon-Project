import type { Metadata } from 'next';
import { PermissionGate } from '@/features/rbac';
import { staffAccess } from '@/features/staff/access';
import { NewStaffView } from './view';

export const metadata: Metadata = {
  title: 'Add Team Member | Salon Partner',
  description: 'Onboard a new member to your salon staff.',
};

export default function NewStaffPage() {
  return (
    <PermissionGate
      requiredPermission={staffAccess.invite}
      title="Add Member Restricted"
      description="You don't have permission to invite or add team members. Please contact your salon owner or manager."
    >
      <NewStaffView />
    </PermissionGate>
  );
}
