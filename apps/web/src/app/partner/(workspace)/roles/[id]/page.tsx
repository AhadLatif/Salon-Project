import type { Metadata } from 'next';
import { PermissionGate } from '@/features/rbac';
import { EditRoleView } from './view';

export const metadata: Metadata = {
  title: 'Edit Role | Salon Partner',
  description: 'Manage permissions and access privileges for this role.',
};

export default function EditRolePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PermissionGate
      requiredPermission="business.roles.manage"
      title="Roles & Permissions Restricted"
      description="You don't have permission to edit roles. Please contact your salon owner."
    >
      <EditRoleView params={params} />
    </PermissionGate>
  );
}
