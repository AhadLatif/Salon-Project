'use client';

import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@salon/ui';
import { AlertTriangle, Check, ChevronDown, MapPin, Pencil, Store, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useCapability } from '@/features/rbac';
import { branchAccess } from '../access';
import { useActiveBranch, useBranchDetails, useDeleteBranch } from '../hooks';
import { BranchDetailOverview } from './branch-detail-overview';

export type BranchDetailTab = 'overview' | 'hours';

const DETAIL_TABS: Array<{ id: BranchDetailTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'hours', label: 'Weekly Hours' },
];

const DAY_LABELS: Record<number, string> = {
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
  7: 'Sunday',
};

interface BranchDetailDrawerProps {
  branchId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (branchId: string) => void;
}

export function BranchDetailDrawer({ branchId, isOpen, onClose, onEdit }: BranchDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<BranchDetailTab>('overview');
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { data: branch, isLoading } = useBranchDetails(branchId);
  const { activeBranch, setActiveBranch } = useActiveBranch();
  const deleteMutation = useDeleteBranch();

  const { allowed: canUpdate } = useCapability(branchAccess.editBasics);
  const { allowed: canDelete } = useCapability(branchAccess.delete);

  const isCurrentActive = activeBranch?.id === branch?.id;

  async function handleDelete() {
    if (!branch) return;
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(branch.id);
      toast.success('Location deleted successfully');
      setIsDeleteDialogOpen(false);
      onClose();
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.message ? err.message : 'Failed to delete location';
      setDeleteError(message);
      toast.error(message);
    }
  }

  function handleSetAsActive() {
    if (!branch) return;
    setActiveBranch(branch);
    toast.success(`Active location switched to ${branch.name}`);
  }

  return (
    <>
      <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <SheetContent
          side="right"
          hideCloseButton
          className="w-full max-w-2xl lg:max-w-3xl p-0 flex flex-col bg-surface shadow-lg border-l border-border"
        >
          <SheetTitle className="sr-only">
            {branch ? `${branch.name} details` : 'Location details'}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Detailed information, opening hours schedule, and location coordinates.
          </SheetDescription>

          {/* Desktop External Floating Close Button (-left-12) */}
          <div className="hidden md:flex absolute -left-12 top-5 z-50">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-primary shadow-md hover:bg-surface-faded border border-border interactive-press-icon cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Mobile Top-Right Close Button */}
          <div className="flex md:hidden absolute right-3.5 top-3.5 z-50">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {isLoading ? (
            <div className="p-8 space-y-4 animate-pulse">
              <div className="h-10 w-48 bg-gray-100 rounded-sm" />
              <div className="h-6 w-32 bg-gray-100 rounded-sm" />
              <div className="h-64 bg-gray-100 rounded-card mt-6" />
            </div>
          ) : !branch ? (
            <div className="p-8 text-center text-muted-foreground text-xs">
              Location details could not be loaded.
            </div>
          ) : (
            <div className="flex-1 flex flex-col md:flex-row h-full overflow-hidden">
              {/* Left Column: Entity Header & Navigation */}
              <div className="w-full md:w-60 lg:w-64 border-b md:border-b-0 md:border-r border-border p-6 flex flex-col gap-6 shrink-0 bg-surface">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3 pr-8 md:pr-0">
                    <div className="min-w-0">
                      <h2 className="text-xl font-bold text-primary truncate">{branch.name}</h2>
                      <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">
                          {branch.city}, {branch.countryCode}
                        </span>
                      </p>
                    </div>
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-faded border-2 border-primary/60 text-primary font-bold text-base shadow-sm">
                      <Store className="h-6 w-6" />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge
                      variant={branch.status === 'active' ? 'outline' : 'secondary'}
                      className="text-2xs"
                    >
                      {branch.status === 'active'
                        ? 'Active'
                        : branch.status === 'inactive'
                          ? 'Inactive'
                          : 'Archived'}
                    </Badge>

                    {(!isCurrentActive || canDelete) && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="rounded-btn text-xs font-semibold h-7 px-2.5 gap-1 border-border hover:bg-surface-faded cursor-pointer"
                          >
                            <span>Actions</span>
                            <ChevronDown className="h-3 w-3 text-muted-foreground" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-48">
                          {!isCurrentActive && (
                            <DropdownMenuItem
                              onClick={handleSetAsActive}
                              className="cursor-pointer gap-2 text-xs"
                            >
                              <Check className="h-3.5 w-3.5 text-primary" />
                              <span>Switch active location</span>
                            </DropdownMenuItem>
                          )}
                          {canDelete && (
                            <DropdownMenuItem
                              onClick={() => setIsDeleteDialogOpen(true)}
                              className="cursor-pointer gap-2 text-xs text-danger focus:text-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-danger" />
                              <span>Delete location</span>
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>

                  {isCurrentActive && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill bg-surface-faded border border-border text-2xs font-semibold text-primary">
                      <Check className="h-3 w-3 text-primary" />
                      <span>Current Active</span>
                    </span>
                  )}
                </div>

                {/* Navigation Tabs matching StaffDetailDrawer & CustomerDetailDrawer */}
                <nav className="flex md:flex-col gap-1.5 overflow-x-auto md:overflow-visible pb-1 md:pb-0 scrollbar-none select-none">
                  {DETAIL_TABS.map((tab) => {
                    const isSelected = activeTab === tab.id;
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
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* Right Column: Tab Content */}
              <div className="flex-1 flex flex-col h-full overflow-hidden bg-surface">
                {/* Header with Tab Title & Edit Location Button */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
                  <h3 className="text-lg font-bold text-primary capitalize">
                    {DETAIL_TABS.find((t) => t.id === activeTab)?.label || activeTab}
                  </h3>

                  {branch && canUpdate && (
                    <Button
                      type="button"
                      onClick={() => onEdit(branch.id)}
                      className="rounded-btn text-xs font-semibold h-8 px-3.5 gap-1.5 bg-primary text-primary-foreground hover:bg-gray-800 interactive-press-btn cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit location</span>
                    </Button>
                  )}
                </div>

                {/* Tab Body View */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                  {activeTab === 'overview' && <BranchDetailOverview branch={branch} />}

                  {activeTab === 'hours' && (
                    <div className="space-y-4">
                      <div className="divide-y divide-border rounded-card border border-border bg-surface overflow-hidden">
                        {[1, 2, 3, 4, 5, 6, 7].map((dayNum) => {
                          const dayHours = branch.openingHours?.filter(
                            (h) => h.dayOfWeek === dayNum,
                          );
                          const isClosedDay =
                            !dayHours ||
                            dayHours.length === 0 ||
                            dayHours.every((h) => h.isClosed || !h.opensAt);

                          return (
                            <div
                              key={dayNum}
                              className="flex items-center justify-between p-3.5 text-xs hover:bg-surface-faded/50 transition-colors"
                            >
                              <span className="font-bold text-primary w-28">
                                {DAY_LABELS[dayNum]}
                              </span>

                              <div className="flex items-center gap-2">
                                {isClosedDay ? (
                                  <Badge variant="secondary" className="text-2xs">
                                    Closed
                                  </Badge>
                                ) : (
                                  dayHours
                                    .filter((h) => !h.isClosed && h.opensAt && h.closesAt)
                                    .map((h, idx) => (
                                      <span
                                        // biome-ignore lint/suspicious/noArrayIndexKey: shift listing
                                        key={idx}
                                        className="font-medium text-primary bg-surface-faded px-2.5 py-1 rounded-sm border border-border text-2xs"
                                      >
                                        {h.opensAt?.slice(0, 5)} - {h.closesAt?.slice(0, 5)}
                                        {h.shiftName && (
                                          <span className="text-muted-foreground ml-1">
                                            ({h.shiftName})
                                          </span>
                                        )}
                                      </span>
                                    ))
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Delete confirmation dialog */}
      <Dialog
        open={isDeleteDialogOpen}
        onOpenChange={(open) => {
          setIsDeleteDialogOpen(open);
          if (!open) setDeleteError(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="space-y-2.5">
            <div className="flex items-start gap-3">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-input border border-danger/30 bg-danger-subtle text-danger"
                aria-hidden="true"
              >
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="space-y-1 min-w-0">
                <DialogTitle className="text-base font-bold text-primary">
                  Delete Location
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
                  Are you sure you want to delete{' '}
                  <strong className="text-primary">{branch?.name}</strong>? This will remove the
                  branch location and associated opening hours schedule.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          {deleteError && (
            <div
              role="alert"
              className="rounded-input border border-danger/30 bg-danger-subtle px-3.5 py-2.5 text-xs font-medium text-danger"
            >
              {deleteError}
            </div>
          )}
          <DialogFooter className="gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDeleteDialogOpen(false)}
              className="rounded-btn h-9 px-4 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
              className="rounded-btn h-9 px-4 text-xs font-semibold cursor-pointer"
            >
              {deleteMutation.isPending ? 'Deleting…' : 'Delete location'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
