import type { Metadata } from 'next';
import { customerAccess } from '@/features/customers/access';
import { PermissionGate } from '@/features/rbac';
import { EditCustomerView } from './view';

export const metadata: Metadata = {
  title: 'Client Details · Salon Workspace',
  description: 'View and manage salon client profile, formulas, and history.',
};

export default function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PermissionGate
      requiredPermission={customerAccess.view}
      title="Client Details Restricted"
      description="You don't have permission to view client profiles. Please contact your salon manager."
    >
      <EditCustomerView params={params} />
    </PermissionGate>
  );
}
