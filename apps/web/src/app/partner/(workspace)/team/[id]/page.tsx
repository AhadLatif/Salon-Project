import type { Metadata } from 'next';
import { PermissionGate } from '@/features/rbac';
import { staffAccess } from '@/features/staff/access';
import { StaffDetailView } from './view';

export const metadata: Metadata = {
  title: 'Edit Team Member | Salon Partner',
  description: 'Manage staff member profile, services, and working schedules.',
};

export default function StaffDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PermissionGate
      requiredPermission={staffAccess.editBasics}
      title="Edit Team Member Restricted"
      description="You don't have permission to modify team member details. Please contact your salon manager."
    >
      <StaffDetailView params={params} />
    </PermissionGate>
  );
}
