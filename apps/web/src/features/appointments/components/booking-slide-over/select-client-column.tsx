'use client';

import { Button, Input } from '@salon/ui';
import { Footprints, Plus, Search, User, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useCustomers } from '@/features/customers/hooks';
import type { Customer } from '@/features/customers/types';
import { QuickAddClientInline } from './quick-add-client-inline';
import type { SelectedClient } from './types';

interface SelectClientColumnProps {
  selectedClient: SelectedClient | null;
  onSelectClient: (client: SelectedClient) => void;
  onClose?: () => void;
}

export function SelectClientColumn({
  selectedClient,
  onSelectClient,
  onClose,
}: SelectClientColumnProps) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [isAddingNew, setIsAddingNew] = useState(false);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: customerData, isLoading } = useCustomers({
    search: debouncedSearch || undefined,
    limit: 20,
  });

  const customers = useMemo(() => {
    const raw: Customer[] = customerData?.customers || [];
    return raw.filter((c) => c.firstName.toLowerCase() !== 'walk-in');
  }, [customerData?.customers]);

  const handleSelectWalkIn = () => {
    onSelectClient({
      id: 'walk-in',
      firstName: 'Walk-In',
      lastName: 'Client',
      isWalkIn: true,
    });
  };

  const handleClientCreated = (created: Customer) => {
    setIsAddingNew(false);
    onSelectClient(created);
  };

  if (isAddingNew) {
    return (
      <div className="flex flex-col h-full w-full flex-1 bg-surface min-w-0">
        <QuickAddClientInline
          onClientCreated={handleClientCreated}
          onCancel={() => setIsAddingNew(false)}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full flex-1 bg-surface min-w-0">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-border">
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-bold text-primary">Select client</h3>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer"
            aria-label="Close client selection"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Search & Actions Bar */}
      <div className="p-3.5 space-y-2.5 border-b border-border bg-surface-faded/30">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email or phone"
            className="h-9 pl-9 pr-3 text-xs rounded-input bg-surface border-border"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsAddingNew(true)}
            className="flex-1 rounded-btn text-xs font-semibold h-8 px-2.5 gap-1.5 border-border hover:bg-surface-faded cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add new client</span>
          </Button>

          <Button
            type="button"
            variant={
              selectedClient &&
              (('isWalkIn' in selectedClient && selectedClient.isWalkIn) ||
                selectedClient.firstName.toLowerCase() === 'walk-in')
                ? 'default'
                : 'outline'
            }
            size="sm"
            onClick={handleSelectWalkIn}
            className="rounded-btn text-xs font-semibold h-8 px-3 gap-1.5 cursor-pointer"
          >
            <Footprints className="h-3.5 w-3.5" />
            <span>Walk-In</span>
          </Button>
        </div>
      </div>

      {/* Clients List */}
      <div className="flex-1 overflow-y-auto divide-y divide-border/60 p-2 scrollbar-none">
        {isLoading ? (
          <div className="py-8 text-center text-xs text-muted-foreground">Searching clients...</div>
        ) : customers.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <p className="text-xs text-muted-foreground">
              {search ? 'No clients found matching query' : 'No clients registered yet'}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsAddingNew(true)}
              className="rounded-btn text-xs font-semibold h-7 px-3 border-border"
            >
              <Plus className="h-3 w-3 mr-1" />
              Create client
            </Button>
          </div>
        ) : (
          customers.map((c) => {
            const isSelected = selectedClient?.id === c.id;
            const initials = `${c.firstName.charAt(0)}${c.lastName?.charAt(0) || ''}`.toUpperCase();

            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectClient(c)}
                className={`w-full flex items-center gap-3 p-2.5 rounded-card text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-surface-faded/80 text-primary'
                }`}
              >
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold shrink-0 ${
                    isSelected
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : 'bg-surface-faded border border-border text-primary'
                  }`}
                >
                  {initials}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <h4
                      className={`truncate text-xs font-bold ${
                        isSelected ? 'text-primary-foreground' : 'text-primary'
                      }`}
                    >
                      {c.firstName} {c.lastName || ''}
                    </h4>
                  </div>
                  <p
                    className={`truncate text-3xs ${
                      isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground'
                    }`}
                  >
                    {c.phoneNumber ||
                      (c.email && !c.email.endsWith('.internal') && !c.email.includes('walkin')
                        ? c.email
                        : 'No contact info')}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
