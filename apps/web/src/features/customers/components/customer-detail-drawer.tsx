'use client';

import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@salon/ui';
import { Archive, ArchiveRestore, ChevronDown, Pencil, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmActionDialog } from '@/components/layout/confirm-action-dialog';
import {
  DetailDrawerErrorState,
  DetailRefreshBanner,
} from '@/components/layout/detail-drawer-error-state';
import { useCapability } from '@/features/rbac';
import { customerAccess } from '../access';
import {
  useAddCustomerNote,
  useArchiveCustomer,
  useCustomerDetails,
  useCustomerNotes,
  useDeleteCustomerNote,
  useUpdateCustomer,
} from '../hooks';
import { CustomerDetailNotesTab } from './customer-detail-notes-tab';
import { CustomerDetailOverviewTab } from './customer-detail-overview-tab';

export type CustomerDetailTab = 'overview' | 'notes';

const DETAIL_TABS: Array<{
  id: CustomerDetailTab;
  label: string;
}> = [
  { id: 'overview', label: 'Overview' },
  { id: 'notes', label: 'Stylist Notes' },
];

interface CustomerDetailDrawerProps {
  customerId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (customerId: string) => void;
}

export function CustomerDetailDrawer({
  customerId,
  isOpen,
  onClose,
  onEdit,
}: CustomerDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<CustomerDetailTab>('overview');
  const [newNote, setNewNote] = useState('');
  const [isArchiveDialogOpen, setIsArchiveDialogOpen] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  const {
    data: customer,
    isLoading: isLoadingCustomer,
    isError: isCustomerError,
    error: customerError,
    refetch: refetchCustomer,
  } = useCustomerDetails(customerId);
  const {
    data: notes,
    isLoading: isLoadingNotes,
    isError: isNotesError,
    refetch: refetchNotes,
  } = useCustomerNotes(customerId);

  const addNoteMutation = useAddCustomerNote();
  const deleteNoteMutation = useDeleteCustomerNote();
  const archiveMutation = useArchiveCustomer();
  const updateMutation = useUpdateCustomer();

  const { allowed: canUpdate } = useCapability(customerAccess.update);
  const { allowed: canDelete } = useCapability(customerAccess.delete);
  const { allowed: canAddNote } = useCapability(customerAccess.addNote);
  const { allowed: canDeleteNote } = useCapability(customerAccess.deleteNote);
  const { allowed: canManageTags } = useCapability(customerAccess.manageTags);

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!newNote.trim() || !customerId) return;
    try {
      await addNoteMutation.mutateAsync({ customerId, note: newNote.trim() });
      setNewNote('');
      toast.success('Stylist note added');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add note');
    }
  }

  async function handleDeleteNote(noteId: string) {
    if (!customerId) return;
    try {
      await deleteNoteMutation.mutateAsync({ customerId, noteId });
      toast.success('Note removed');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete note');
    }
  }

  async function handleToggleStatusRequest() {
    if (!customerId || !customer) return;
    if (customer.status === 'archived') {
      try {
        await updateMutation.mutateAsync({
          customerId,
          payload: { status: 'active' },
        });
        toast.success('Client restored to active directory');
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to update client status');
      }
      return;
    }
    setArchiveError(null);
    setIsArchiveDialogOpen(true);
  }

  async function handleConfirmArchive() {
    if (!customerId) return;
    setArchiveError(null);
    try {
      await archiveMutation.mutateAsync(customerId);
      setIsArchiveDialogOpen(false);
      toast.success('Client archived');
    } catch (err) {
      setArchiveError(err instanceof Error ? err.message : 'Failed to archive client');
    }
  }

  const fullName = customer ? `${customer.firstName} ${customer.lastName || ''}`.trim() : 'Client';
  const initials = customer
    ? `${customer.firstName?.[0] || ''}${customer.lastName ? customer.lastName[0] : ''}`.toUpperCase() ||
      'C'
    : 'C';

  return (
    <>
      <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <SheetContent
          side="right"
          hideCloseButton
          className="w-full max-w-2xl lg:max-w-3xl p-0 flex flex-col bg-surface shadow-lg border-l border-border"
        >
          <SheetTitle className="sr-only">
            {customer ? `${fullName} details` : 'Client details'}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Personal profile, contact numbers, formulas, and stylist notes.
          </SheetDescription>

          {/* 1. Desktop Floating Close Button (Outside Left of Sheet) */}
          <div className="hidden md:flex absolute -left-12 top-5 z-50">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              title="Close"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-primary shadow-md hover:bg-surface-faded border border-border interactive-press-icon cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 2. Mobile Clean Top-Right Close Button (< md:) */}
          <div className="flex md:hidden absolute right-3.5 top-3.5 z-50">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              title="Close"
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded interactive-press-icon cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* 3. Responsive 2-Column Body */}
          <div className="flex-1 flex flex-col md:flex-row h-full overflow-hidden">
            {/* Left Column: Identity & Vertical Navigation */}
            <div className="w-full md:w-60 lg:w-64 border-b md:border-b-0 md:border-r border-border p-6 flex flex-col gap-6 shrink-0 bg-surface">
              {isLoadingCustomer && !customer ? (
                <div className="animate-pulse space-y-3">
                  <div className="h-14 w-14 rounded-full bg-gray-100" />
                  <div className="h-5 w-32 bg-gray-100 rounded-input" />
                </div>
              ) : customer ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3 pr-8 md:pr-0">
                    <div className="min-w-0">
                      <h2 className="text-xl font-bold text-primary truncate">{fullName}</h2>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Client since {new Date(customer.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-faded border-2 border-primary text-primary font-bold text-base shadow-sm">
                      {initials}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge variant={customer.status === 'active' ? 'outline' : 'secondary'}>
                      {customer.status}
                    </Badge>
                    {((customer.status === 'active' && canDelete) ||
                      (customer.status !== 'active' && canUpdate)) && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="rounded-btn text-xs font-semibold h-7 px-2.5 gap-1 border-border hover:bg-surface-faded interactive-press-subtle"
                          >
                            <span>Actions</span>
                            <ChevronDown className="h-3 w-3 text-muted-foreground" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-44">
                          <DropdownMenuItem
                            onClick={handleToggleStatusRequest}
                            disabled={archiveMutation.isPending || updateMutation.isPending}
                            className="cursor-pointer gap-2 text-xs"
                          >
                            {customer.status === 'active' ? (
                              <>
                                <Archive className="h-3.5 w-3.5 text-danger" />
                                <span className="text-danger">Archive client</span>
                              </>
                            ) : (
                              <>
                                <ArchiveRestore className="h-3.5 w-3.5 text-success" />
                                <span>Restore client</span>
                              </>
                            )}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </div>
              ) : null}

              <nav className="flex md:flex-col gap-1.5 overflow-x-auto md:overflow-visible pb-1 md:pb-0 scrollbar-none select-none">
                {DETAIL_TABS.map((tab) => {
                  const isSelected = activeTab === tab.id;
                  const badgeCount =
                    tab.id === 'notes' && !isNotesError ? (notes?.length ?? 0) : undefined;

                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center justify-between gap-2 px-3.5 py-1.5 md:py-2.5 rounded-pill md:rounded-input text-xs font-semibold cursor-pointer select-none text-left shrink-0 whitespace-nowrap transition-colors duration-150 ${
                        isSelected
                          ? 'bg-primary text-primary-foreground font-bold shadow-sm md:bg-surface-faded md:text-primary'
                          : 'text-muted-foreground hover:text-primary bg-surface-faded/60 border border-border/40 md:border-transparent md:bg-transparent hover:bg-surface-faded'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {badgeCount !== undefined && badgeCount > 0 && (
                        <span
                          className={`text-2xs font-bold px-1.5 py-0.5 rounded-pill leading-none ${
                            isSelected
                              ? 'bg-primary-foreground/20 text-primary-foreground md:bg-surface md:border md:border-border md:text-muted-foreground'
                              : 'bg-surface border border-border text-muted-foreground'
                          }`}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Right Column: Tab Content */}
            <div className="flex-1 flex flex-col h-full overflow-hidden bg-surface">
              <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
                <h3 className="text-lg font-bold text-primary capitalize">
                  {DETAIL_TABS.find((t) => t.id === activeTab)?.label || activeTab}
                </h3>

                {customer && canUpdate && (
                  <Button
                    type="button"
                    onClick={() => onEdit(customer.id)}
                    className="rounded-btn text-xs font-semibold h-8 px-3.5 gap-1.5 bg-primary text-primary-foreground hover:bg-gray-800 interactive-press-btn cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit client</span>
                  </Button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-6">
                {isLoadingCustomer && !customer ? (
                  <div className="animate-pulse space-y-4">
                    <div className="h-28 bg-gray-100 rounded-input" />
                    <div className="h-40 bg-gray-100 rounded-input" />
                  </div>
                ) : !customer ? (
                  <DetailDrawerErrorState
                    error={customerError}
                    entityLabel="client"
                    onRetry={() => refetchCustomer()}
                    onClose={onClose}
                  />
                ) : (
                  <div className="space-y-6 animate-step-enter">
                    {isCustomerError && (
                      <DetailRefreshBanner
                        error={customerError}
                        entityLabel="client"
                        onRetry={() => refetchCustomer()}
                      />
                    )}
                    {activeTab === 'overview' && (
                      <CustomerDetailOverviewTab
                        customer={customer}
                        canManageTags={canManageTags}
                      />
                    )}
                    {activeTab === 'notes' && (
                      <CustomerDetailNotesTab
                        notes={notes ?? []}
                        isLoadingNotes={isLoadingNotes}
                        isNotesError={isNotesError}
                        onRetryNotes={() => refetchNotes()}
                        newNote={newNote}
                        onNewNoteChange={setNewNote}
                        onAddNote={handleAddNote}
                        isAddingNote={addNoteMutation.isPending}
                        onDeleteNote={handleDeleteNote}
                        canAddNote={canAddNote}
                        canDeleteNote={canDeleteNote}
                      />
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <ConfirmActionDialog
        open={isArchiveDialogOpen}
        onOpenChange={setIsArchiveDialogOpen}
        title={`Archive ${fullName}?`}
        description="Archived clients are hidden from the active client directory and cannot be edited until restored. Their historical appointments and notes are preserved."
        confirmLabel="Archive client"
        pendingLabel="Archiving…"
        isPending={archiveMutation.isPending}
        errorMessage={archiveError}
        onConfirm={handleConfirmArchive}
      />
    </>
  );
}

export { CustomerDetailDrawer as CustomerDrawer };
