import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PermissionGate } from '@/features/rbac';
import { NewServiceView } from '@/features/services';

export const metadata: Metadata = {
  title: 'Edit Service | Catalog | Salon Workspace',
  description: 'Update salon service offering details, pricing, duration, and branch allocations.',
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface EditServicePageProps {
  params: Promise<{ serviceId: string }>;
}

export default async function EditServicePage({ params }: EditServicePageProps) {
  const { serviceId } = await params;
  if (!UUID_REGEX.test(serviceId)) {
    notFound();
  }
  return (
    <PermissionGate
      requiredPermission="service.update"
      title="Edit Service Restricted"
      description="You don't have permission to modify service offerings. Please contact your salon manager."
    >
      <NewServiceView serviceId={serviceId} />
    </PermissionGate>
  );
}
