import type { Metadata } from 'next';
import { customerAccess } from '@/features/customers/access';
import { PermissionGate } from '@/features/rbac';
import { NewCustomerView } from './view';

export const metadata: Metadata = {
  title: 'Add a new client · Salon Workspace',
  description: 'Create and configure a new client profile in your salon workspace.',
};

export default function NewCustomerPage() {
  return (
    <PermissionGate
      requiredPermission={customerAccess.create}
      title="Create Client Restricted"
      description="You don't have permission to add new clients. Please contact your salon manager."
    >
      <NewCustomerView />
    </PermissionGate>
  );
}
