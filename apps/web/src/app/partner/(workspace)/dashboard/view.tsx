'use client';

import { Avatar, Badge, Button, Card } from '@salon/ui';
import { ArrowRight, CalendarDays, Mail, Phone, Scissors, Store, Users } from 'lucide-react';
import Link from 'next/link';
import { useSession } from '@/features/auth/session';
import { useActiveBusiness } from '@/features/business/context';
import { useCustomers } from '@/features/customers/hooks';

export function DashboardView() {
  const { user } = useSession();
  const { activeBusiness } = useActiveBusiness();

  const { data: customerData, isLoading: isLoadingCustomers } = useCustomers({
    page: 1,
    limit: 5,
    status: 'all',
  });

  const firstName = user?.fullName?.split(' ')[0] ?? 'there';
  const totalCustomers = customerData?.meta?.total ?? 0;
  const recentCustomers = customerData?.customers ?? [];

  return (
    <div className="space-y-8 pb-12">
      {/* Welcome Banner */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-input bg-primary text-primary-foreground">
              <Store className="h-3.5 w-3.5" />
            </span>
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {activeBusiness?.name || 'Salon Workspace'}
            </span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-primary">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
            Here is what is happening across your salon today.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" asChild className="gap-2 rounded-btn text-xs font-semibold">
            <Link href="/partner/calendar">
              <CalendarDays className="h-4 w-4" />
              <span>Calendar</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {/* Total Customers Card */}
        <Card className="p-6 rounded-card border border-border bg-surface shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-input bg-surface-faded border border-border text-primary">
              <Users className="h-5 w-5" />
            </div>
            <Link
              href="/partner/customers"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <span>View directory</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div>
            <p className="text-xs font-medium text-muted-foreground">Client Directory</p>
            <h2 className="mt-1 text-3xl font-bold tracking-tight text-primary">
              {isLoadingCustomers ? '—' : totalCustomers}
            </h2>
          </div>

          <p className="text-xs text-muted-foreground">
            {totalCustomers === 0
              ? 'No client profiles added yet. Start by creating one.'
              : `${totalCustomers} total registered client profiles in your CRM.`}
          </p>
        </Card>

        {/* Appointments Card */}
        <Card className="p-6 rounded-card border border-border bg-surface shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-input bg-surface-faded border border-border text-primary">
              <CalendarDays className="h-5 w-5" />
            </div>
            <Link
              href="/partner/calendar"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <span>Open schedule</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div>
            <p className="text-xs font-medium text-muted-foreground">Appointments Today</p>
            <h2 className="mt-1 text-3xl font-bold tracking-tight text-primary">0</h2>
          </div>

          <p className="text-xs text-muted-foreground">
            Calendar is clear. New client bookings will show up here.
          </p>
        </Card>

        {/* Services Card */}
        <Card className="p-6 rounded-card border border-border bg-surface shadow-sm space-y-4 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-input bg-surface-faded border border-border text-primary">
              <Scissors className="h-5 w-5" />
            </div>
            <Link
              href="/partner/services"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <span>Manage catalog</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div>
            <p className="text-xs font-medium text-muted-foreground">Service Catalog</p>
            <h2 className="mt-1 text-3xl font-bold tracking-tight text-primary">Active</h2>
          </div>

          <p className="text-xs text-muted-foreground">
            Configure haircutting, coloring, facials, and grooming rates.
          </p>
        </Card>
      </div>

      {/* Recent Clients Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-primary">Recent Clients</h2>
            <p className="text-xs text-muted-foreground">
              Latest client profiles added to your CRM directory.
            </p>
          </div>
          <Link
            href="/partner/customers"
            className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
          >
            <span>All clients ({totalCustomers})</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {isLoadingCustomers ? (
          <div className="rounded-card border border-border bg-surface p-8 text-center space-y-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-primary mx-auto" />
            <p className="text-xs text-muted-foreground">Loading client directory…</p>
          </div>
        ) : recentCustomers.length === 0 ? (
          <div className="rounded-card border border-dashed border-border bg-surface p-10 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface-faded border border-border text-muted-foreground">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-primary">No clients registered yet</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Add your first client to keep track of booking history, styling notes, and formulas.
              </p>
            </div>
            <Button asChild variant="outline" size="sm" className="rounded-btn text-xs gap-1.5">
              <Link href="/partner/customers">
                <Users className="h-3.5 w-3.5" />
                <span>Go to Client Directory</span>
              </Link>
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 rounded-card border border-border bg-surface overflow-hidden shadow-sm">
            {recentCustomers.map((customer) => {
              const fullName = `${customer.firstName} ${customer.lastName || ''}`.trim();
              const initials = `${customer.firstName[0] || ''}${
                customer.lastName ? customer.lastName[0] : ''
              }`.toUpperCase();

              return (
                <Link
                  key={customer.id}
                  href={`/partner/customers/${customer.id}`}
                  className="w-full flex items-center justify-between p-4 hover:bg-surface-faded transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3.5">
                    <Avatar initials={initials} size="sm" />
                    <div>
                      <p className="text-sm font-semibold text-primary">{fullName}</p>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                        {customer.email && (
                          <span className="flex items-center gap-1">
                            <Mail className="h-3 w-3" />
                            <span>{customer.email}</span>
                          </span>
                        )}
                        {customer.phoneNumber && (
                          <span className="flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            <span>{customer.phoneNumber}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Badge variant={customer.status === 'active' ? 'outline' : 'secondary'}>
                      {customer.status}
                    </Badge>
                    <span className="text-xs text-muted-foreground hidden sm:inline-block">
                      {customer.createdAt ? new Date(customer.createdAt).toLocaleDateString() : ''}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
