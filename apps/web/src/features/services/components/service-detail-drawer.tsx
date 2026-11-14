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
import { ChevronDown, Pencil, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmActionDialog } from '@/components/layout/confirm-action-dialog';
import {
  DetailDrawerErrorState,
  DetailRefreshBanner,
} from '@/components/layout/detail-drawer-error-state';
import { useCapability } from '@/features/rbac';
import { Money } from '@/lib/money';
import { ColorDot } from '../color-palette';
import { useDeleteService, useServiceCategories, useServiceDetails } from '../hooks';
import { ServiceDetailTabs } from './service-detail-tabs';

export type ServiceDetailTab = 'overview' | 'pricing' | 'online';

const DETAIL_TABS: Array<{
  id: ServiceDetailTab;
  label: string;
}> = [
  { id: 'overview', label: 'Overview' },
  { id: 'pricing', label: 'Pricing & Duration' },
  { id: 'online', label: 'Online Booking' },
];

interface ServiceDetailDrawerProps {
  serviceId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (serviceId: string) => void;
}

export function ServiceDetailDrawer({
  serviceId,
  isOpen,
  onClose,
  onEdit,
}: ServiceDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<ServiceDetailTab>('overview');
  const [isDeactivateDialogOpen, setIsDeactivateDialogOpen] = useState(false);
  const [deactivateError, setDeactivateError] = useState<string | null>(null);

  const {
    data: service,
    isLoading,
    isError: isServiceError,
    error: serviceError,
    refetch: refetchService,
  } = useServiceDetails(serviceId);
  const { data: categories = [], isError: isCategoriesError } = useServiceCategories();
  const deleteServiceMutation = useDeleteService();

  const { allowed: canUpdate } = useCapability('service.update');
  const { allowed: canDelete } = useCapability('service.delete');

  const categoryName =
    service?.categoryName?.trim() ||
    (!isCategoriesError && categories.find((c) => c.id === service?.categoryId)?.name) ||
    'General';

  function handleRequestDeactivate() {
    setDeactivateError(null);
    setIsDeactivateDialogOpen(true);
  }

  async function handleConfirmDeactivate() {
    if (!serviceId || !service) return;
    setDeactivateError(null);
    try {
      await deleteServiceMutation.mutateAsync(serviceId);
      setIsDeactivateDialogOpen(false);
      toast.success(`Service "${service.name}" deactivated`);
      onClose();
    } catch (err) {
      setDeactivateError(err instanceof Error ? err.message : 'Failed to deactivate service');
    }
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
            {service ? `${service.name} details` : 'Service details'}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Detailed service specifications, pricing intervals, duration, and booking settings.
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
              {isLoading && !service ? (
                <div className="animate-pulse space-y-3">
                  <div className="h-12 w-12 rounded-full bg-gray-100" />
                  <div className="h-5 w-32 bg-gray-100 rounded-input" />
                </div>
              ) : service ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3 pr-8 md:pr-0">
                    <div className="min-w-0">
                      <h2 className="text-xl font-bold text-primary truncate">{service.name}</h2>
                      <p className="text-xs text-muted-foreground mt-0.5">{categoryName}</p>
                    </div>
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-faded border border-border shadow-sm">
                      <ColorDot color={service.color || 'service-1'} className="h-6 w-6" />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge variant={service.isBookable ? 'success' : 'outline'}>
                      {service.isBookable ? 'Active online' : 'Offline only'}
                    </Badge>
                    <Money
                      value={service.defaultPrice}
                      className="text-xs font-semibold text-primary"
                    />
                  </div>

                  {canDelete && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-btn text-xs font-semibold h-8 px-3 gap-1.5 border-border hover:bg-surface-faded interactive-press-subtle"
                        >
                          <span>Actions</span>
                          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-48">
                        <DropdownMenuItem
                          onClick={handleRequestDeactivate}
                          disabled={deleteServiceMutation.isPending}
                          className="cursor-pointer gap-2 text-xs text-danger focus:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-danger" />
                          <span>Deactivate service</span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              ) : null}

              <nav className="flex md:flex-col gap-1.5 overflow-x-auto md:overflow-visible pb-1 md:pb-0 scrollbar-none select-none">
                {DETAIL_TABS.map((tab) => {
                  const isSelected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center px-3.5 py-1.5 md:py-2.5 rounded-pill md:rounded-input text-xs font-semibold cursor-pointer select-none text-left shrink-0 whitespace-nowrap transition-colors duration-150 ${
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
              <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
                <h3 className="text-lg font-bold text-primary capitalize">
                  {DETAIL_TABS.find((t) => t.id === activeTab)?.label || activeTab}
                </h3>

                {service && canUpdate && (
                  <Button
                    type="button"
                    onClick={() => onEdit(service.id)}
                    className="rounded-btn text-xs font-semibold h-8 px-3.5 gap-1.5 bg-primary text-primary-foreground hover:bg-gray-800 interactive-press-btn cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit service</span>
                  </Button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-6">
                {isLoading && !service ? (
                  <div className="animate-pulse space-y-4">
                    <div className="h-28 bg-gray-100 rounded-input" />
                    <div className="h-40 bg-gray-100 rounded-input" />
                  </div>
                ) : !service ? (
                  <DetailDrawerErrorState
                    error={serviceError}
                    entityLabel="service"
                    onRetry={() => refetchService()}
                    onClose={onClose}
                  />
                ) : (
                  <>
                    {isServiceError && (
                      <DetailRefreshBanner
                        error={serviceError}
                        entityLabel="service"
                        onRetry={() => refetchService()}
                      />
                    )}
                    <ServiceDetailTabs
                      activeTab={activeTab}
                      service={service}
                      categoryName={categoryName}
                    />
                  </>
                )}
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <ConfirmActionDialog
        open={isDeactivateDialogOpen}
        onOpenChange={setIsDeactivateDialogOpen}
        title={`Deactivate ${service?.name || 'this service'}?`}
        description="Deactivating removes this service from your active booking menu and online channels. Historical appointment records remain intact."
        confirmLabel="Deactivate service"
        pendingLabel="Deactivating…"
        isPending={deleteServiceMutation.isPending}
        errorMessage={deactivateError}
        onConfirm={handleConfirmDeactivate}
      />
    </>
  );
}
