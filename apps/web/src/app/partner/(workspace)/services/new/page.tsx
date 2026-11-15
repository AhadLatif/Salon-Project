import type { Metadata } from 'next';
import { PermissionGate } from '@/features/rbac';
import { NewServiceView } from '@/features/services';

export const metadata: Metadata = {
  title: 'New Service | Catalog | Salon Workspace',
  description: 'Create a new salon service offering with pricing, duration, and menu category.',
};

export default function NewServicePage() {
  return (
    <PermissionGate
      requiredPermission="service.create"
      title="Create Service Restricted"
      description="You don't have permission to create services. Please contact your salon manager."
    >
      <NewServiceView />
    </PermissionGate>
  );
}
