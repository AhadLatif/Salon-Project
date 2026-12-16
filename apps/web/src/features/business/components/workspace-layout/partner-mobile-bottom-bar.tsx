'use client';

import { CalendarDays, LayoutGrid, Plus, Tag, UsersRound } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCapability } from '@/features/rbac';
import { isRouteActive } from './partner-navigation.config';
import s from './workspace-chrome.module.css';

interface PartnerMobileBottomBarProps {
  onNewAction?: () => void;
  activeBranchId?: string;
}

export function PartnerMobileBottomBar({
  onNewAction,
  activeBranchId,
}: PartnerMobileBottomBarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { allowed: canViewCatalog } = useCapability('service.read');
  const { allowed: canViewClients } = useCapability('customer.read');
  const { allowed: canCreateAppointment } = useCapability('appointment.create');

  const left = [
    { href: '/partner/calendar', label: 'Calendar', icon: CalendarDays },
    ...(canViewCatalog ? [{ href: '/partner/services', label: 'Catalog', icon: Tag }] : []),
  ];
  const right = [
    ...(canViewClients ? [{ href: '/partner/customers', label: 'Clients', icon: UsersRound }] : []),
    { href: '/partner/menu', label: 'Menu', ariaLabel: 'More options menu', icon: LayoutGrid },
  ];

  function handleCenterAction() {
    if (!canCreateAppointment) return;
    if (onNewAction) {
      onNewAction();
      return;
    }
    const query = new URLSearchParams({ action: 'new' });
    if (activeBranchId) query.set('bookingLocation', activeBranchId);
    router.push(`/partner/calendar?${query}`);
  }

  function tab({ href, label, ariaLabel, icon: Icon }: (typeof right)[number]) {
    return (
      <Link
        key={href}
        href={href}
        aria-label={ariaLabel ?? label}
        aria-current={isRouteActive(pathname, href) ? 'page' : undefined}
        className={s.mobileTab}
      >
        <span className={s.tabIcon}>
          <Icon size={19} aria-hidden="true" />
        </span>
        <span>{label}</span>
      </Link>
    );
  }

  return (
    <nav data-partner-mobile-nav aria-label="Mobile navigation" className={s.mobileBar}>
      {left.map(tab)}
      {canCreateAppointment && (
        <button
          type="button"
          onClick={handleCenterAction}
          aria-label="New appointment"
          className={s.mobileTab}
        >
          <span data-partner-primary className={s.newIcon}>
            <Plus size={21} aria-hidden="true" />
          </span>
          <span>New</span>
        </button>
      )}
      {right.map(tab)}
    </nav>
  );
}
