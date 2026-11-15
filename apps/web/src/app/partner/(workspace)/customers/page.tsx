import type { Metadata } from 'next';
import { customerAccess } from '@/features/customers/access';
import { PermissionGate } from '@/features/rbac';
import { CustomersView } from './view';

export const metadata: Metadata = {
  title: 'Customers · Salon Workspace',
  description: 'Manage salon clients, contact information, history, and notes.',
};

export default function CustomersPage() {
  return (
    <PermissionGate
      requiredPermission={customerAccess.list}
      title="Client Directory Restricted"
      description="You don't have permission to view salon clients. Please contact your salon manager."
    >
      <CustomersView />
    </PermissionGate>
  );
}
