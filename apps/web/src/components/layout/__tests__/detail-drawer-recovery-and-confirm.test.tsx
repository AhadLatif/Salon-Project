import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-client';

let mockCustomerQuery: {
  data: unknown;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: ReturnType<typeof vi.fn>;
};
let mockNotesQuery: {
  data: unknown;
  isLoading: boolean;
  isError: boolean;
  refetch: ReturnType<typeof vi.fn>;
};
let mockServiceQuery: {
  data: unknown;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: ReturnType<typeof vi.fn>;
};
let mockStaffQuery: {
  data: unknown;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: ReturnType<typeof vi.fn>;
};

vi.mock('@radix-ui/react-dialog', async () => {
  const actual =
    await vi.importActual<typeof import('@radix-ui/react-dialog')>('@radix-ui/react-dialog');
  return {
    ...actual,
    Portal: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  };
});

vi.mock('@/features/rbac', () => ({
  useCapability: () => ({
    allowed: true,
    status: 'allowed',
    isOwner: false,
    reason: 'permitted',
  }),
  useBusinessMembers: () => ({ data: [] }),
  useTransferOwnership: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/features/customers/hooks', () => ({
  useCustomerDetails: () => mockCustomerQuery,
  useCustomerNotes: () => mockNotesQuery,
  useCustomerTags: () => ({ data: [], isLoading: false, isError: false }),
  useAddCustomerNote: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteCustomerNote: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useArchiveCustomer: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateCustomer: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAssignCustomerTag: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRemoveCustomerTag: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreateCustomerTag: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/features/services/hooks', () => ({
  useServiceDetails: () => mockServiceQuery,
  useServiceCategories: () => ({ data: [], isError: false }),
  useDeleteService: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/features/staff/hooks', () => ({
  useStaffMembers: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }),
  useStaffMemberDetails: () => mockStaffQuery,
  useDeactivateStaffMember: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateStaffMember: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useResendStaffInvitation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCancelStaffInvitation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import { CustomerDetailDrawer } from '@/features/customers/components/customer-detail-drawer';
import { ServiceDetailDrawer } from '@/features/services/components/service-detail-drawer';
import { StaffDetailDrawer } from '@/features/staff/components/staff-detail-drawer';
import { ConfirmActionDialog } from '../confirm-action-dialog';
import {
  DetailDrawerErrorState,
  resolveDetailErrorPresentation,
} from '../detail-drawer-error-state';

describe('Detail Drawer Error Recovery & Destructive Confirmation Contract (FE-19, FE-22)', () => {
  beforeEach(() => {
    mockCustomerQuery = {
      data: undefined,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    };
    mockNotesQuery = {
      data: undefined,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };
    mockServiceQuery = {
      data: undefined,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    };
    mockStaffQuery = {
      data: undefined,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    };
  });

  it('classifies 404, 403, and retryable 500/network errors distinctly (FE-19)', () => {
    const notFound = resolveDetailErrorPresentation(new ApiError(404, 'Not found'), 'service');
    expect(notFound).toMatchObject({
      kind: 'not_found',
      title: 'Service not found',
      canRetry: false,
    });

    const forbidden = resolveDetailErrorPresentation(new ApiError(403, 'Denied'), 'client');
    expect(forbidden).toMatchObject({
      kind: 'forbidden',
      title: 'Access restricted',
      canRetry: false,
    });

    const serverErr = resolveDetailErrorPresentation(
      new ApiError(503, 'Upstream database unavailable'),
      'team member',
    );
    expect(serverErr).toMatchObject({
      kind: 'retryable',
      title: 'Unable to load team member',
      description: 'Upstream database unavailable',
      canRetry: true,
    });

    const notFoundHtml = renderToStaticMarkup(
      <DetailDrawerErrorState
        error={new ApiError(404, 'Missing')}
        entityLabel="service"
        onRetry={() => {}}
      />,
    );
    expect(notFoundHtml).toContain('Service not found');
    expect(notFoundHtml).not.toContain('Try again');

    const retryableHtml = renderToStaticMarkup(
      <DetailDrawerErrorState
        error={new ApiError(500, 'Connection reset')}
        entityLabel="service"
        onRetry={() => {}}
      />,
    );
    expect(retryableHtml).toContain('Unable to load service');
    expect(retryableHtml).toContain('Try again');
  });

  it('renders contextual failure states in Customer, Service, and Staff detail drawers instead of blank bodies (FE-19)', () => {
    mockCustomerQuery = {
      data: undefined,
      isLoading: false,
      isError: true,
      error: new ApiError(403, 'Forbidden'),
      refetch: vi.fn(),
    };
    mockNotesQuery = {
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: vi.fn(),
    };

    const customerHtml = renderToStaticMarkup(
      <CustomerDetailDrawer
        customerId="cust-1"
        isOpen={true}
        onClose={() => {}}
        onEdit={() => {}}
      />,
    );
    expect(customerHtml).toContain('Access restricted');
    expect(customerHtml).not.toContain('Try again');

    mockServiceQuery = {
      data: undefined,
      isLoading: false,
      isError: true,
      error: new ApiError(404, 'Service not found'),
      refetch: vi.fn(),
    };
    const serviceHtml = renderToStaticMarkup(
      <ServiceDetailDrawer
        serviceId="svc-404"
        isOpen={true}
        onClose={() => {}}
        onEdit={() => {}}
      />,
    );
    expect(serviceHtml).toContain('Service not found');

    mockStaffQuery = {
      data: undefined,
      isLoading: false,
      isError: true,
      error: new ApiError(502, 'Gateway timeout'),
      refetch: vi.fn(),
    };
    const staffHtml = renderToStaticMarkup(
      <StaffDetailDrawer
        staffMemberId="staff-1"
        isOpen={true}
        onClose={() => {}}
        onEdit={() => {}}
      />,
    );
    expect(staffHtml).toContain('Unable to load team member');
    expect(staffHtml).toContain('Gateway timeout');
    expect(staffHtml).toContain('Try again');
  });

  it('preserves stale detail data with an explicit refresh-failure banner when background refetch fails (FE-19)', () => {
    mockServiceQuery = {
      data: {
        id: 'svc-1',
        businessId: 'biz-1',
        categoryId: 'cat-1',
        name: 'Balayage Color',
        description: 'Full hand-painted highlights',
        defaultDurationMinutes: 120,
        defaultPrice: '185.00',
        bufferBeforeMinutes: 0,
        bufferAfterMinutes: 15,
        color: 'service-1',
        isBookable: true,
      },
      isLoading: false,
      isError: true,
      error: new ApiError(500, 'Refresh timed out'),
      refetch: vi.fn(),
    };

    const html = renderToStaticMarkup(
      <ServiceDetailDrawer serviceId="svc-1" isOpen={true} onClose={() => {}} onEdit={() => {}} />,
    );

    expect(html).toContain('Balayage Color');
    expect(html).toContain('Showing last loaded service');
    expect(html).toContain('Refresh timed out');
    expect(html).toContain('Retry');
  });

  it('enforces entity-named confirmation, pending duplicate-lock, and inline error feedback in ConfirmActionDialog (FE-22)', () => {
    const idleHtml = renderToStaticMarkup(
      <ConfirmActionDialog
        open={true}
        onOpenChange={() => {}}
        title="Archive Sara Khan?"
        description="Archived clients are hidden from the active client directory."
        confirmLabel="Archive client"
        pendingLabel="Archiving…"
        isPending={false}
        onConfirm={() => {}}
      />,
    );
    expect(idleHtml).toContain('Archive Sara Khan?');
    expect(idleHtml).toContain('Archive client');
    expect(idleHtml).toContain('Cancel');

    const pendingAndErrorHtml = renderToStaticMarkup(
      <ConfirmActionDialog
        open={true}
        onOpenChange={() => {}}
        title="Deactivate Balayage Color?"
        description="Deactivating removes this service from your active booking menu."
        confirmLabel="Deactivate service"
        pendingLabel="Deactivating…"
        isPending={true}
        errorMessage="Cannot deactivate service with pending checkout"
        onConfirm={() => {}}
      />,
    );

    expect(pendingAndErrorHtml).toContain('Deactivating…');
    expect(pendingAndErrorHtml).toContain('Cannot deactivate service with pending checkout');

    const buttons = pendingAndErrorHtml.match(/<button[^>]*>[\s\S]*?<\/button>/g) ?? [];
    const cancelBtn = buttons.find((b) => b.includes('>Cancel<')) ?? '';
    const confirmBtn = buttons.find((b) => b.includes('Deactivating…')) ?? '';
    expect(cancelBtn).toContain('disabled=""');
    expect(confirmBtn).toContain('disabled=""');
  });
});
