import type { Metadata } from 'next';
import { BranchesListView, branchAccess } from '@/features/branches';
import { PermissionGate } from '@/features/rbac';

export const metadata: Metadata = {
  title: 'Locations | Salon Partner',
  description: 'Manage salon branches, physical addresses, opening hours, and regional settings.',
};

export default function BranchPage() {
  return (
    <PermissionGate
      requiredPermission={branchAccess.list}
      redirectTo="/partner/calendar"
      title="Locations Restricted"
      description="You don't have permission to view salon branch locations. Please contact your salon manager."
    >
      <BranchesListView />
    </PermissionGate>
  );
}
