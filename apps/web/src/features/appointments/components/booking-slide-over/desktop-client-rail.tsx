'use client';

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@salon/ui';
import {
  Calendar,
  ChevronDown,
  Footprints,
  Mail,
  Phone,
  RefreshCw,
  Sparkles,
  Trash2,
  User,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { SelectClientColumn } from './select-client-column';
import { isWalkInClient, type SelectedClient } from './types';

interface DesktopClientRailProps {
  showClientColumn: boolean;
  selectedClient: SelectedClient | null;
  onSelectClient: (client: SelectedClient) => void;
  onOpenClientColumn: () => void;
  onCloseClientColumn: () => void;
  onClearClient?: () => void;
  onViewProfile?: (customerId: string) => void;
}

export function DesktopClientRail({
  showClientColumn,
  selectedClient,
  onSelectClient,
  onOpenClientColumn,
  onCloseClientColumn,
  onClearClient,
  onViewProfile,
}: DesktopClientRailProps) {
  const isWalkIn = isWalkInClient(selectedClient);

  const cleanEmail =
    selectedClient?.email &&
    !selectedClient.email.endsWith('.internal') &&
    !selectedClient.email.includes('walkin')
      ? selectedClient.email
      : null;

  const phone = selectedClient?.phoneNumber || null;

  // Format creation date if available on Customer entity
  const createdDateStr = (() => {
    if (!selectedClient || !('createdAt' in selectedClient) || !selectedClient.createdAt) {
      return null;
    }
    try {
      const d = new Date(selectedClient.createdAt);
      return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
      return null;
    }
  })();

  const genderStr =
    selectedClient && 'gender' in selectedClient && selectedClient.gender
      ? selectedClient.gender.replace('_', ' ')
      : null;

  const dobStr =
    selectedClient && 'dateOfBirth' in selectedClient && selectedClient.dateOfBirth
      ? selectedClient.dateOfBirth
      : null;

  const railWidthClass = showClientColumn
    ? 'w-[320px]'
    : selectedClient
      ? 'w-[280px]'
      : 'w-[220px]';

  return (
    <div
      className={`border-r border-border bg-surface h-full flex flex-col shrink-0 transition-[width] duration-200 ease-out select-none ${railWidthClass}`}
    >
      {showClientColumn ? (
        <SelectClientColumn
          selectedClient={selectedClient}
          onSelectClient={onSelectClient}
          onClose={onCloseClientColumn}
        />
      ) : selectedClient ? (
        <div className="flex flex-col h-full overflow-y-auto p-4 space-y-5 scrollbar-none">
          {/* Client Avatar & Identity matching Fresha Image */}
          <div className="flex flex-col items-center text-center pt-2">
            <div className="relative mb-3">
              <div
                className={`flex h-20 w-20 items-center justify-center rounded-full text-2xl font-bold shadow-sm ${
                  isWalkIn
                    ? 'bg-primary/10 text-primary border border-border'
                    : 'bg-primary text-primary-foreground'
                }`}
              >
                {isWalkIn ? (
                  <Footprints className="h-9 w-9 text-primary" />
                ) : (
                  `${selectedClient.firstName.charAt(0)}${selectedClient.lastName?.charAt(0) || ''}`.toUpperCase()
                )}
              </div>
              <div className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-surface border border-border text-primary shadow-sm">
                {isWalkIn ? <Footprints className="h-3 w-3" /> : <UserCheck className="h-3 w-3" />}
              </div>
            </div>

            <h3 className="text-base font-extrabold text-primary tracking-tight">
              {isWalkIn
                ? 'Walk-In Client'
                : `${selectedClient.firstName} ${selectedClient.lastName || ''}`}
            </h3>

            {cleanEmail && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1 truncate max-w-full">
                <Mail className="h-3 w-3 shrink-0" />
                <span className="truncate">{cleanEmail}</span>
              </div>
            )}

            {phone && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                <Phone className="h-3 w-3 shrink-0" />
                <span>{phone}</span>
              </div>
            )}

            {isWalkIn && (
              <p className="text-2xs text-muted-foreground mt-1">
                Walk-in booking • No contact info
              </p>
            )}
          </div>

          {/* Actions Dropdown matching Fresha Image 3 (View Profile removed per user instruction) */}
          <div className="pt-1">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full rounded-btn text-xs font-semibold h-8 gap-1 border-border hover:bg-surface-faded cursor-pointer"
                >
                  <span>Actions</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-52">
                <DropdownMenuItem
                  onClick={() => {
                    if (onClearClient) {
                      onClearClient();
                    } else {
                      onOpenClientColumn();
                    }
                  }}
                  className="cursor-pointer text-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5 mr-2" />
                  <span>Remove client</span>
                </DropdownMenuItem>

                {!isWalkIn && onViewProfile && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => onViewProfile(selectedClient.id)}
                      className="cursor-pointer text-xs"
                    >
                      <User className="h-3.5 w-3.5 mr-2" />
                      <span>View client profile</span>
                    </DropdownMenuItem>
                  </>
                )}

                <DropdownMenuItem
                  onClick={() => {
                    if (onClearClient) {
                      onClearClient();
                      toast.success('Client removed from booking.');
                    } else {
                      toast.error('Client cannot be deleted from active appointment.');
                    }
                  }}
                  className="cursor-pointer text-xs text-danger focus:text-danger hover:bg-danger-subtle"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-2 text-danger" />
                  <span>Delete client</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Fresha-style Client Meta Information list */}
          <div className="border-t border-border pt-4 space-y-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 shrink-0 text-muted-foreground/70" />
              <span>{genderStr ? `Pronouns / Gender: ${genderStr}` : 'No pronouns added'}</span>
            </div>

            <div className="flex items-center gap-2.5">
              <Calendar className="h-4 w-4 shrink-0 text-muted-foreground/70" />
              <span>{dobStr ? `Birthday: ${dobStr}` : 'No date of birth'}</span>
            </div>

            {createdDateStr && (
              <div className="flex items-center gap-2.5">
                <User className="h-4 w-4 shrink-0 text-muted-foreground/70" />
                <span>Created {createdDateStr}</span>
              </div>
            )}
          </div>

          {/* Quick Change Banner at Bottom */}
          <div className="mt-auto pt-4 border-t border-border">
            <button
              type="button"
              onClick={onOpenClientColumn}
              className="w-full py-2 text-center text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Select different client
            </button>
          </div>
        </div>
      ) : (
        /* Empty State: The entire sidebar is an interactive clickable target (Point 7) */
        <button
          type="button"
          onClick={onOpenClientColumn}
          aria-label="Add or select client for this appointment"
          className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-surface hover:bg-surface-faded/40 transition-colors cursor-pointer group"
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary mb-3 group-hover:bg-primary group-hover:text-primary-foreground transition-colors shadow-sm">
            <UserPlus className="h-6 w-6" />
          </div>
          <h4 className="text-sm font-bold text-primary group-hover:underline">Add client</h4>
          <p className="text-xs text-muted-foreground mt-1.5 leading-snug max-w-[160px]">
            Click anywhere to search existing clients or choose walk-in
          </p>
          <span className="mt-4 inline-flex items-center text-xs font-semibold text-primary border border-border px-3 py-1 rounded-btn bg-surface group-hover:bg-surface-faded shadow-sm">
            Search clients
          </span>
        </button>
      )}
    </div>
  );
}
