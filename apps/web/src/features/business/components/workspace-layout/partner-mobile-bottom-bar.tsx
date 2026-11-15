'use client';

import { CalendarDays, LayoutGrid, Plus, Smile, Tag } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCapability } from '@/features/rbac';
import { isRouteActive } from './partner-navigation.config';

interface PartnerMobileBottomBarProps {
  onNewAction?: () => void;
}

export function PartnerMobileBottomBar({ onNewAction }: PartnerMobileBottomBarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const { allowed: canViewCatalog } = useCapability('service.read');
  const { allowed: canViewClients } = useCapability('customer.read');
  const { allowed: canCreateAppointment } = useCapability('appointment.create');

  const isCalendar = isRouteActive(pathname, '/partner/calendar');
  const isCatalog = isRouteActive(pathname, '/partner/services');
  const isClients = isRouteActive(pathname, '/partner/customers');
  const isMenu = isRouteActive(pathname, '/partner/menu');

  function handleCenterAction() {
    if (!canCreateAppointment) return;
    if (onNewAction) {
      onNewAction();
    } else {
      router.push('/partner/calendar?action=new');
    }
  }

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 min-h-16 border-t border-border bg-surface/95 backdrop-blur-md px-3 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom,0px))] flex items-center justify-between shadow-lg"
    >
      {/* 1. Calendar */}
      <Link
        href="/partner/calendar"
        aria-label="Calendar"
        aria-current={isCalendar ? 'page' : undefined}
        className={`flex min-h-11 flex-1 flex-col items-center justify-center py-1 transition-colors interactive-press-icon ${
          isCalendar ? 'text-primary' : 'text-muted-foreground hover:text-primary'
        }`}
      >
        <CalendarDays className="h-5 w-5" aria-hidden="true" />
        <span className={`text-2xs mt-0.5 ${isCalendar ? 'font-bold' : 'font-semibold'}`}>
          Calendar
        </span>
      </Link>

      {/* 2. Catalog */}
      {canViewCatalog && (
        <Link
          href="/partner/services"
          aria-label="Catalog"
          aria-current={isCatalog ? 'page' : undefined}
          className={`flex min-h-11 flex-1 flex-col items-center justify-center py-1 transition-colors interactive-press-icon ${
            isCatalog ? 'text-primary' : 'text-muted-foreground hover:text-primary'
          }`}
        >
          <Tag className="h-5 w-5" aria-hidden="true" />
          <span className={`text-2xs mt-0.5 ${isCatalog ? 'font-bold' : 'font-semibold'}`}>
            Catalog
          </span>
        </Link>
      )}

      {/* 3. Center Elevated Quick-Add Pill Button */}
      {canCreateAppointment && (
        <div className="flex-1 flex items-center justify-center -mt-5">
          <button
            type="button"
            onClick={handleCenterAction}
            aria-label="Create appointment or action"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white shadow-md transition-transform duration-150 ease-out active:scale-95 hover:opacity-95 cursor-pointer"
          >
            <Plus className="h-6 w-6 stroke-[2.5]" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* 4. Clients / CRM */}
      {canViewClients && (
        <Link
          href="/partner/customers"
          aria-label="Clients"
          aria-current={isClients ? 'page' : undefined}
          className={`flex min-h-11 flex-1 flex-col items-center justify-center py-1 transition-colors interactive-press-icon ${
            isClients ? 'text-primary' : 'text-muted-foreground hover:text-primary'
          }`}
        >
          <Smile className="h-5 w-5" aria-hidden="true" />
          <span className={`text-2xs mt-0.5 ${isClients ? 'font-bold' : 'font-semibold'}`}>
            Clients
          </span>
        </Link>
      )}

      {/* 5. Menu / More -> /partner/menu */}
      <Link
        href="/partner/menu"
        aria-label="More options menu"
        aria-current={isMenu ? 'page' : undefined}
        className={`flex min-h-11 flex-1 flex-col items-center justify-center py-1 transition-colors interactive-press-icon ${
          isMenu ? 'text-primary' : 'text-muted-foreground hover:text-primary'
        }`}
      >
        <span
          className={`inline-flex items-center justify-center rounded-pill px-3 py-0.5 transition-colors duration-150 ${
            isMenu ? 'bg-surface-faded' : ''
          }`}
        >
          <LayoutGrid className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className={`text-2xs mt-0.5 ${isMenu ? 'font-bold' : 'font-semibold'}`}>Menu</span>
      </Link>
    </nav>
  );
}
