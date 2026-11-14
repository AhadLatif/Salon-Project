import type { Metadata } from 'next';
import { PermissionGate } from '@/features/rbac';
import { NewRoleView } from './view';

export const metadata: Metadata = {
  title: 'Add Role | Salon Partner',
  description: 'Create a new custom permission role with granular access privileges.',
};

export default function NewRolePage() {
  return (
    <PermissionGate
      requiredPermission="business.roles.manage"
      title="Roles & Permissions Restricted"
      description="You don't have permission to create custom roles. Please contact your salon owner."
    >
      <NewRoleView />
    </PermissionGate>
  );
}
