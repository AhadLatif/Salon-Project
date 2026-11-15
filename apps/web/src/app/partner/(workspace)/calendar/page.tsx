import type { Metadata } from 'next';
import { appointmentAccess } from '@/features/appointments/access';
import { PermissionGate } from '@/features/rbac';
import { CalendarView } from './view';

export const metadata: Metadata = {
  title: 'Calendar & Appointments | Salon Workspace',
  description: 'Manage staff schedules, client bookings, and salon appointments.',
};

export default function CalendarPage() {
  return (
    <PermissionGate
      requiredPermission={appointmentAccess.viewCalendar}
      redirectTo="/partner/profile"
      title="Calendar Restricted"
      description="You don't have permission to view salon appointments. Redirecting to your profile."
    >
      <CalendarView />
    </PermissionGate>
  );
}
