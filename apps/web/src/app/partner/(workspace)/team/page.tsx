import type { Metadata } from 'next';
import { PermissionGate } from '@/features/rbac';
import { staffAccess } from '@/features/staff/access';
import { StaffListView } from './view';

export const metadata: Metadata = {
  title: 'Team Members | Salon Partner',
  description: 'Manage salon staff, roles, working schedules, and service assignments.',
};

export default function TeamPage() {
  return (
    <PermissionGate
      requiredPermission={staffAccess.list}
      title="Team Directory Restricted"
      description="You don't have permission to view team members. Please contact your salon manager."
    >
      <StaffListView />
    </PermissionGate>
  );
}
