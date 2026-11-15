import type { Metadata } from 'next';
import { PermissionGate } from '@/features/rbac';
import { DashboardView } from './view';

export const metadata: Metadata = { title: 'Partner Dashboard · Salon Workspace' };

export default function DashboardPage() {
  return (
    <PermissionGate
      requiredPermission="business.read"
      redirectTo="/partner/calendar"
      title="Dashboard Restricted"
      description="Dashboard analytics and business overviews are available to salon managers and owners."
    >
      <DashboardView />
    </PermissionGate>
  );
}
