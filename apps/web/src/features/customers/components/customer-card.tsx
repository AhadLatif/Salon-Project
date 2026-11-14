'use client';

import { Badge } from '@salon/ui';
import { ChevronRight, Mail, Phone } from 'lucide-react';
import type { Customer } from '../types';

interface CustomerCardProps {
  customer: Customer;
  onSelect: (customer: Customer) => void;
}

export function CustomerCard({ customer, onSelect }: CustomerCardProps) {
  const fullName = `${customer.firstName} ${customer.lastName || ''}`.trim();
  const initials = `${customer.firstName?.[0] || 'C'}${
    customer.lastName ? customer.lastName[0] : ''
  }`.toUpperCase();

  return (
    <button
      type="button"
      onClick={() => onSelect(customer)}
      className="group relative flex w-full items-center justify-between gap-4 p-4 rounded-card border border-border bg-surface hover:border-gray-300 hover:shadow-sm active:scale-[0.99] transition-[border-color,box-shadow,transform] duration-150 ease-out transform-gpu cursor-pointer select-none text-left"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        {/* Avatar with accent border matching StaffCard */}
        <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-faded border-2 border-primary/60 text-primary font-bold text-sm shadow-sm">
          <span>{initials}</span>
        </div>

        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-bold text-primary truncate group-hover:underline">
              {fullName}
            </h4>
            <Badge
              variant={customer.status === 'active' ? 'outline' : 'secondary'}
              className="text-2xs"
            >
              {customer.status}
            </Badge>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground truncate">
            {customer.email && (
              <span className="flex items-center gap-1 truncate">
                <Mail className="h-3 w-3 shrink-0" />
                <span className="truncate">{customer.email}</span>
              </span>
            )}
            {customer.phoneNumber && (
              <span className="flex items-center gap-1 shrink-0">
                <Phone className="h-3 w-3 shrink-0" />
                <span>{customer.phoneNumber}</span>
              </span>
            )}
            {!customer.email && !customer.phoneNumber && <span>No contact info</span>}
          </div>

          {customer.tags && customer.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {customer.tags.map((tag) => (
                <span
                  key={tag.id}
                  className="text-2xs font-semibold px-2 py-0.5 rounded-pill bg-surface-faded border border-border text-muted-foreground"
                >
                  {tag.name}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <div className="flex items-center gap-1 text-xs text-primary group-hover:translate-x-0.5 transition-transform h-8 px-2 font-medium">
          <span>View</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </div>
      </div>
    </button>
  );
}
