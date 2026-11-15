import type { Metadata } from 'next';
import { PermissionGate, RolesListView } from '@/features/rbac';

export const metadata: Metadata = {
  title: 'Roles & Permissions | Salon Partner',
  description: 'Manage staff roles, permission matrices, and access privileges across your salon.',
};

export default function RolesPage() {
  return (
    <PermissionGate
      requiredPermission="business.roles.manage"
      title="Roles & Permissions Restricted"
      description="You don't have permission to view or manage team roles. Please contact your salon owner."
    >
      <RolesListView />
    </PermissionGate>
  );
}
