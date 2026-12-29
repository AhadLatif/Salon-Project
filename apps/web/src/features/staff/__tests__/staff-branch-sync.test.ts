import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/features/branches', () => ({
  useBranches: () => ({
    data: [
      { id: 'branch-a', name: 'Downtown Studio' },
      { id: 'branch-b', name: 'Uptown Lounge' },
    ],
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

import { StaffBranchesPanel } from '../components/staff-branches-panel';
import { DEFAULT_STAFF_VALUES } from '../components/staff-editor-schema';
import {
  computeBranchSyncPlan,
  StaffSyncPartialError,
  syncStaffMember,
} from '../components/staff-editor-sync';
import type { StaffMember } from '../types';

const mockCreatedStaff: StaffMember = {
  id: 'staff-created-1',
  businessId: 'biz-1',
  businessMemberId: 'bm-1',
  displayName: 'Zainab Ali',
  email: 'zainab@example.com',
  avatarMediaId: null,
  biography: null,
  jobTitle: 'Senior Stylist',
  employmentType: 'full_time',
  hireDate: null,
  languages: null,
  socialLinks: null,
  status: 'active',
  excludeFromAutoAssignment: false,
  invitationStatus: 'invited',
  createdAt: '2026-11-06T00:00:00.000Z',
  updatedAt: '2026-11-06T00:00:00.000Z',
};

describe('Staff Branch Synchronization & Partial Recovery Contract (FE-12)', () => {
  it('computes exact no-op, primary-only promotion, and remove-old-primary plans without redundant 409 writes', () => {
    // 1. Unchanged assignments -> zero mutations
    expect(
      computeBranchSyncPlan({
        initialBranchIds: new Set(['branch-a', 'branch-b']),
        initialPrimaryBranchId: 'branch-a',
        selectedBranchIds: new Set(['branch-a', 'branch-b']),
        primaryBranchId: 'branch-a',
      }),
    ).toEqual({
      effectivePrimaryBranchId: 'branch-a',
      promoteOrAddPrimary: null,
      additionalBranchesToAdd: [],
      branchesToRemove: [],
    });

    // 2. Primary-only change among already-assigned branches
    expect(
      computeBranchSyncPlan({
        initialBranchIds: new Set(['branch-a', 'branch-b']),
        initialPrimaryBranchId: 'branch-a',
        selectedBranchIds: new Set(['branch-a', 'branch-b']),
        primaryBranchId: 'branch-b',
      }),
    ).toEqual({
      effectivePrimaryBranchId: 'branch-b',
      promoteOrAddPrimary: 'branch-b',
      additionalBranchesToAdd: [],
      branchesToRemove: [],
    });

    // 3. Remove old primary A and retain B as primary
    expect(
      computeBranchSyncPlan({
        initialBranchIds: new Set(['branch-a', 'branch-b']),
        initialPrimaryBranchId: 'branch-a',
        selectedBranchIds: new Set(['branch-b']),
        primaryBranchId: 'branch-b',
      }),
    ).toEqual({
      effectivePrimaryBranchId: 'branch-b',
      promoteOrAddPrimary: 'branch-b',
      additionalBranchesToAdd: [],
      branchesToRemove: ['branch-a'],
    });
  });

  it('promotes retained branch B to primary BEFORE unassigning old primary A, and recovers cleanly if unassign fails partway', async () => {
    const callLog: string[] = [];
    let shouldFailUnassign = true;

    const updateMutation = {
      mutateAsync: vi.fn(async () => {
        callLog.push('updateProfile');
        return mockCreatedStaff;
      }),
    };
    const assignBranchMutation = {
      mutateAsync: vi.fn(
        async ({
          payload,
        }: {
          staffMemberId: string;
          payload: { branchId: string; isPrimary?: boolean };
        }) => {
          callLog.push(`assignBranch:${payload.branchId}:primary=${Boolean(payload.isPrimary)}`);
        },
      ),
    };
    const unassignBranchMutation = {
      mutateAsync: vi.fn(async ({ branchId }: { staffMemberId: string; branchId: string }) => {
        callLog.push(`unassignBranch:${branchId}`);
        if (shouldFailUnassign) {
          throw new Error('Network timeout while unassigning branch');
        }
      }),
    };
    const noopMutation = { mutateAsync: vi.fn(async () => ({})) };

    // Attempt 1: promote B succeeds, unassign A fails
    let partialErr: StaffSyncPartialError | undefined;
    try {
      await syncStaffMember({
        data: { ...DEFAULT_STAFF_VALUES, displayName: 'Zainab Ali' },
        isEditing: true,
        staffMemberId: 'staff-1',
        selectedServiceIds: new Set(),
        selectedBranchIds: new Set(['branch-b']),
        primaryBranchId: 'branch-b',
        serverServiceIds: new Set(),
        serverBranchIds: new Set(['branch-a', 'branch-b']),
        serverPrimaryBranchId: 'branch-a',
        createMutation: { mutateAsync: vi.fn() },
        updateMutation,
        assignServiceMutation: noopMutation,
        unassignServiceMutation: noopMutation,
        assignBranchMutation,
        unassignBranchMutation,
      });
    } catch (err) {
      partialErr = err as StaffSyncPartialError;
    }

    expect(partialErr).toBeInstanceOf(StaffSyncPartialError);
    // B was promoted BEFORE A was unassigned
    expect(callLog).toEqual([
      'updateProfile',
      'assignBranch:branch-b:primary=true',
      'unassignBranch:branch-a',
    ]);
    // Committed baseline reflects that B is now primary while A is still assigned on server
    expect(Array.from(partialErr?.committedBranchIds ?? [])).toEqual(['branch-a', 'branch-b']);
    expect(partialErr?.committedPrimaryBranchId).toBe('branch-b');

    // Attempt 2 (Retry): uses committed baseline -> skips assignBranch(B) (avoiding 409!) and only unassigns A
    callLog.length = 0;
    shouldFailUnassign = false;

    const retryResult = await syncStaffMember({
      data: { ...DEFAULT_STAFF_VALUES, displayName: 'Zainab Ali' },
      isEditing: true,
      staffMemberId: 'staff-1',
      selectedServiceIds: new Set(),
      selectedBranchIds: new Set(['branch-b']),
      primaryBranchId: 'branch-b',
      serverServiceIds: partialErr?.committedServiceIds,
      serverBranchIds: partialErr?.committedBranchIds,
      serverPrimaryBranchId: partialErr?.committedPrimaryBranchId,
      createMutation: { mutateAsync: vi.fn() },
      updateMutation,
      assignServiceMutation: noopMutation,
      unassignServiceMutation: noopMutation,
      assignBranchMutation,
      unassignBranchMutation,
    });

    expect(callLog).toEqual(['updateProfile', 'unassignBranch:branch-a']);
    expect(Array.from(retryResult.committedBranchIds)).toEqual(['branch-b']);
    expect(retryResult.committedPrimaryBranchId).toBe('branch-b');
  });

  it('reconciles created staff ID on create-mode partial failure so retry updates instead of duplicating', async () => {
    const createMutation = { mutateAsync: vi.fn(async () => mockCreatedStaff) };
    const updateMutation = { mutateAsync: vi.fn(async () => mockCreatedStaff) };
    let failSecondService = true;

    const assignServiceMutation = {
      mutateAsync: vi.fn(
        async ({ payload }: { staffMemberId: string; payload: { serviceId: string } }) => {
          if (payload.serviceId === 'svc-2' && failSecondService) {
            throw new Error('Temporary 502 on svc-2');
          }
        },
      ),
    };
    const assignBranchMutation = { mutateAsync: vi.fn(async () => ({})) };
    const noopMutation = { mutateAsync: vi.fn(async () => ({})) };

    let partialErr: StaffSyncPartialError | undefined;
    try {
      await syncStaffMember({
        data: { ...DEFAULT_STAFF_VALUES, displayName: 'Zainab Ali' },
        isEditing: false,
        selectedServiceIds: new Set(['svc-1', 'svc-2']),
        selectedBranchIds: new Set(['branch-a']),
        primaryBranchId: 'branch-a',
        createMutation,
        updateMutation,
        assignServiceMutation,
        unassignServiceMutation: noopMutation,
        assignBranchMutation,
        unassignBranchMutation: noopMutation,
      });
    } catch (err) {
      partialErr = err as StaffSyncPartialError;
    }

    expect(partialErr).toBeInstanceOf(StaffSyncPartialError);
    expect(partialErr?.staffId).toBe('staff-created-1');
    expect(Array.from(partialErr?.committedServiceIds ?? [])).toEqual(['svc-1']);
    expect(Array.from(partialErr?.committedBranchIds ?? [])).toEqual([]);
    expect(createMutation.mutateAsync).toHaveBeenCalledTimes(1);

    // Retry switches to edit reconciliation using partialErr.staffId -> 0 extra createMutation calls!
    failSecondService = false;
    const recovered = await syncStaffMember({
      data: { ...DEFAULT_STAFF_VALUES, displayName: 'Zainab Ali' },
      isEditing: true,
      staffMemberId: partialErr?.staffId,
      selectedServiceIds: new Set(['svc-1', 'svc-2']),
      selectedBranchIds: new Set(['branch-a']),
      primaryBranchId: 'branch-a',
      serverServiceIds: partialErr?.committedServiceIds,
      serverBranchIds: partialErr?.committedBranchIds,
      serverPrimaryBranchId: partialErr?.committedPrimaryBranchId,
      createMutation,
      updateMutation,
      assignServiceMutation,
      unassignServiceMutation: noopMutation,
      assignBranchMutation,
      unassignBranchMutation: noopMutation,
    });

    expect(createMutation.mutateAsync).toHaveBeenCalledTimes(1);
    expect(updateMutation.mutateAsync).toHaveBeenCalledTimes(1);
    expect(Array.from(recovered.committedServiceIds)).toEqual(['svc-1', 'svc-2']);
    expect(Array.from(recovered.committedBranchIds)).toEqual(['branch-a']);
    expect(recovered.committedPrimaryBranchId).toBe('branch-a');
  });

  it('renders unchecked checkboxes truthfully when selectedBranchIds is empty instead of faking all-assigned', () => {
    const html = renderToStaticMarkup(
      createElement(StaffBranchesPanel, {
        selectedBranchIds: new Set<string>(),
        onChangeSelectedBranches: () => {},
        primaryBranchId: undefined,
        onChangePrimaryBranch: () => {},
      }),
    );

    expect(html).toContain('0 of 2 assigned');
    expect(html).not.toContain('checked=""');
    expect(html).not.toContain('>Primary<');
  });

  it('omits roleId from PATCH payload when roleId is unchanged so managers without business.roles.manage can save profile and branch updates', async () => {
    const updateMutation = {
      mutateAsync: vi.fn(async () => mockCreatedStaff),
    };
    const noopMutation = { mutateAsync: vi.fn(async () => ({})) };

    await syncStaffMember({
      data: { ...DEFAULT_STAFF_VALUES, displayName: 'Zainab Ali', jobTitle: 'Senior Stylist' },
      isEditing: true,
      staffMemberId: 'staff-1',
      selectedRoleId: 'role-high',
      currentRoleId: 'role-high',
      selectedServiceIds: new Set(),
      selectedBranchIds: new Set(['branch-a']),
      primaryBranchId: 'branch-a',
      serverServiceIds: new Set(),
      serverBranchIds: new Set(['branch-a']),
      serverPrimaryBranchId: 'branch-a',
      createMutation: { mutateAsync: vi.fn() },
      updateMutation,
      assignServiceMutation: noopMutation,
      unassignServiceMutation: noopMutation,
      assignBranchMutation: noopMutation,
      unassignBranchMutation: noopMutation,
    });

    expect(updateMutation.mutateAsync).toHaveBeenCalledTimes(1);
    expect(updateMutation.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        staffMemberId: 'staff-1',
        payload: expect.objectContaining({
          roleId: undefined,
        }),
      }),
    );
  });
});
