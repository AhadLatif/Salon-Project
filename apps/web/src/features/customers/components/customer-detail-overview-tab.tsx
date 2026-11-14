'use client';

import type { Customer } from '../types';
import { CustomerTagsManager } from './customer-tags-manager';

interface CustomerDetailOverviewTabProps {
  customer: Customer;
  canManageTags: boolean;
}

export function CustomerDetailOverviewTab({
  customer,
  canManageTags,
}: CustomerDetailOverviewTabProps) {
  return (
    <div className="space-y-5">
      <div className="p-4 rounded-input border border-border bg-surface-faded/30 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Contact Information
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <span className="text-muted-foreground block text-2xs">Email</span>
            <span className="font-semibold text-primary truncate block">
              {customer.email || '—'}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground block text-2xs">Phone</span>
            <span className="font-semibold text-primary">{customer.phoneNumber || '—'}</span>
          </div>
          <div>
            <span className="text-muted-foreground block text-2xs">Date of birth</span>
            <span className="font-semibold text-primary">{customer.dateOfBirth || '—'}</span>
          </div>
          <div>
            <span className="text-muted-foreground block text-2xs">Gender</span>
            <span className="font-semibold text-primary capitalize">
              {customer.gender?.replace(/_/g, ' ') || '—'}
            </span>
          </div>
        </div>
      </div>

      <div className="p-4 rounded-input border border-border bg-surface-faded/30 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Marketing Preferences
        </h4>
        <p className="text-xs text-primary leading-relaxed">
          {customer.marketingOptIn
            ? 'Client has opted in to marketing communication, promotions, and newsletter updates.'
            : 'Client has opted out of marketing communications.'}
        </p>
      </div>

      <div className="p-4 rounded-input border border-border bg-surface-faded/30 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Client Tags
        </h4>
        <CustomerTagsManager
          customerId={customer.id}
          assignedTags={customer.tags}
          readOnly={!canManageTags}
        />
      </div>
    </div>
  );
}
