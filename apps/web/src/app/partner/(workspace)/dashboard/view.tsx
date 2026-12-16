'use client';

import { Avatar, Badge, Button, Card } from '@salon/ui';
import { ArrowRight, CalendarDays, MapPin, Scissors, Users } from 'lucide-react';
import Link from 'next/link';
import { WorkspacePageHeader } from '@/components/layout/workspace-page-header';
import { appointmentAccess } from '@/features/appointments/access';
import { useSession } from '@/features/auth/session';
import { branchAccess } from '@/features/branches/access';
import { useActiveBusiness } from '@/features/business/context';
import { useCustomers } from '@/features/customers/hooks';
import { useCapability } from '@/features/rbac';
import { serviceAccess } from '@/features/services/access';
import s from './dashboard.module.css';

const clientRead = { allOf: ['customer.read'] } as const;
const clientQuery = { page: 1, limit: 5, status: 'all' } as const;

function RecentClients() {
  const { data, isLoading, isError, refetch } = useCustomers(clientQuery);
  const clients = data?.customers ?? [];
  const total = data?.meta?.total;

  return (
    <Card className={s.clients}>
      <section aria-labelledby="recent-clients">
        <header className={s.panelHead}>
          <div>
            <h2 id="recent-clients">Recent clients</h2>
            <p>
              {total !== undefined && !isError
                ? `${total} in your directory`
                : 'Your latest client profiles'}
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/partner/customers">
              All clients <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </Button>
        </header>
        {isLoading ? (
          <p role="status" className={s.clientMessage}>
            Loading client profiles…
          </p>
        ) : isError ? (
          <div className={s.clientMessage}>
            <p role="alert">Client profiles couldn’t load.</p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        ) : clients.length === 0 ? (
          <p className={s.clientMessage}>
            No clients yet. Open the directory to add your first client.
          </p>
        ) : (
          <ul className={s.clientList}>
            {clients.map((client) => {
              const name =
                [client.firstName, client.lastName].filter(Boolean).join(' ') || 'Unnamed client';
              const initials =
                `${client.firstName?.[0] ?? ''}${client.lastName?.[0] ?? ''}`.toUpperCase();
              return (
                <li key={client.id}>
                  <Link href={`/partner/customers/${client.id}`} className={s.clientRow}>
                    <Avatar initials={initials} size="sm" />
                    <span className={s.clientName}>
                      <strong>{name}</strong>
                      {(client.email || client.phoneNumber) && (
                        <small>{client.email || client.phoneNumber}</small>
                      )}
                    </span>
                    <Badge variant={client.status === 'active' ? 'outline' : 'secondary'}>
                      {client.status}
                    </Badge>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </Card>
  );
}

export function DashboardView() {
  const { user } = useSession();
  const { activeBusiness, activeBranch } = useActiveBusiness();
  const { allowed: canViewCalendar } = useCapability(appointmentAccess.viewCalendar);
  const { allowed: canViewClients } = useCapability(clientRead);
  const { allowed: canViewServices } = useCapability(serviceAccess.list);
  const { allowed: canViewLocations } = useCapability(branchAccess.list);
  const firstName = user?.fullName?.split(' ')[0] ?? 'there';
  const shortcuts = [
    {
      icon: Users,
      href: '/partner/customers',
      title: 'Client directory',
      detail: 'Find client profiles',
      allowed: canViewClients,
    },
    {
      icon: Scissors,
      href: '/partner/services',
      title: 'Service menu',
      detail: 'Review prices and durations',
      allowed: canViewServices,
    },
    {
      icon: MapPin,
      href: '/partner/branch',
      title: 'Locations',
      detail: 'Check branch details and hours',
      allowed: canViewLocations,
    },
  ].filter((item) => item.allowed);

  return (
    <div className={s.dashboard}>
      <WorkspacePageHeader
        context={activeBusiness?.name ?? 'Salon workspace'}
        title={`Welcome back, ${firstName}`}
        description="Open your schedule or jump to a task."
        actions={
          activeBranch?.name ? <Badge variant="outline">{activeBranch.name}</Badge> : undefined
        }
      />
      <div className={s.layout}>
        {canViewCalendar && (
          <section className={s.calendar} aria-labelledby="partner-schedule">
            <div className={s.calendarIcon}>
              <CalendarDays size={22} aria-hidden="true" />
            </div>
            <div className={s.calendarCopy}>
              <h2 id="partner-schedule">Appointments</h2>
              <p>See your schedule and manage visits in the calendar.</p>
            </div>
            <Button asChild variant="outline">
              <Link href="/partner/calendar">
                Open calendar <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </Button>
          </section>
        )}
        {shortcuts.length > 0 && (
          <Card className={s.shortcuts}>
            <nav aria-labelledby="partner-actions">
              <header className={s.panelHead}>
                <h2 id="partner-actions">Quick actions</h2>
              </header>
              <ul className={s.shortcutList}>
                {shortcuts.map(({ icon: Icon, href, title, detail }) => (
                  <li key={href}>
                    <Link href={href} className={s.shortcutRow}>
                      <span className={s.shortcutIcon}>
                        <Icon size={18} aria-hidden="true" />
                      </span>
                      <span>
                        <strong>{title}</strong>
                        <small>{detail}</small>
                      </span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </Card>
        )}
        {canViewClients && <RecentClients />}
      </div>
    </div>
  );
}
