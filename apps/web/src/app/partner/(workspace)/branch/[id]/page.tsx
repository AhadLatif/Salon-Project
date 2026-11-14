import type { Metadata } from 'next';
import { branchAccess } from '@/features/branches';
import { PermissionGate } from '@/features/rbac';
import { EditBranchView } from './view';

export const metadata: Metadata = {
  title: 'Edit Location | Salon Partner',
  description: 'Manage salon branch details, opening hours schedule, and regional settings.',
};

export default function EditBranchPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PermissionGate
      requiredPermission={branchAccess.view}
      redirectTo="/partner/branch"
      title="Location Details Restricted"
      description="You don't have permission to view salon locations. Please contact your salon manager."
    >
      <EditBranchView params={params} />
    </PermissionGate>
  );
}
