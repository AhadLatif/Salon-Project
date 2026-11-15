import type { Metadata } from 'next';
import { branchAccess } from '@/features/branches';
import { PermissionGate } from '@/features/rbac';
import { NewBranchView } from './view';

export const metadata: Metadata = {
  title: 'Add Location | Salon Partner',
  description: 'Add a new physical salon branch location.',
};

export default function NewBranchPage() {
  return (
    <PermissionGate
      requiredPermission={branchAccess.create}
      redirectTo="/partner/branch"
      title="Create Location Restricted"
      description="You don't have permission to create salon branch locations. Please contact your salon owner."
    >
      <NewBranchView />
    </PermissionGate>
  );
}
