import { beforeEach, describe, expect, it } from 'vitest';
import type { Branch } from '@/features/branches/types';
import type { BusinessSummary } from '../api';
import {
  applyBranchSelection,
  applyBusinessSelection,
  EMPTY_WORKSPACE_PREFS,
  readWorkspacePrefs,
  resolveActiveBranch,
  resolveActiveBusiness,
  resolvePostLoginDestination,
  shouldRedirectFromOnboarding,
  writeWorkspacePrefs,
} from '../workspace-state';

const storageMap = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => storageMap.get(key) ?? null,
  setItem: (key: string, val: string) => {
    storageMap.set(key, val);
  },
  removeItem: (key: string) => {
    storageMap.delete(key);
  },
  clear: () => {
    storageMap.clear();
  },
};

Object.defineProperty(globalThis, 'localStorage', {
  value: localStorageMock,
  writable: true,
  configurable: true,
});
Object.defineProperty(globalThis, 'window', {
  value: globalThis,
  writable: true,
  configurable: true,
});

function makeBusiness(id: string, name: string): BusinessSummary {
  return {
    id,
    name,
    slug: name.toLowerCase().replace(/\s+/g, '-'),
    status: 'active',
    phoneNumber: '+12025550101',
    email: 'contact@salon.com',
    description: null,
    socialLinks: null,
  };
}

function makeBranch(id: string, businessId: string, name: string): Branch {
  return {
    id,
    businessId,
    name,
    phoneNumber: '+12025550101',
    email: null,
    timezone: 'America/New_York',
    currency: 'USD',
    addressLine1: '123 Main St',
    addressLine2: null,
    city: 'New York',
    state: 'NY',
    postalCode: '10001',
    countryCode: 'US',
    latitude: null,
    longitude: null,
    status: 'active',
    openingHours: [],
    createdAt: '2026-11-06T00:00:00.000Z',
    updatedAt: '2026-11-06T00:00:00.000Z',
  };
}

describe('Workspace State Pure Derivation & Multi-Tenant Isolation', () => {
  const salon1 = makeBusiness('salon-1', 'Salon One');
  const salon2 = makeBusiness('salon-2', 'Salon Two');
  const salon3 = makeBusiness('salon-3', 'Salon Three');

  const salon1Branches = [
    makeBranch('s1-b1', 'salon-1', 'Salon 1 Branch A'),
    makeBranch('s1-b2', 'salon-1', 'Salon 1 Branch B'),
  ];
  const salon2Branches = [
    makeBranch('s2-b1', 'salon-2', 'Salon 2 Branch A'),
    makeBranch('s2-b2', 'salon-2', 'Salon 2 Branch B'),
  ];

  beforeEach(() => {
    localStorage.clear();
  });

  it('derives activeBusiness and activeBranch synchronously on the first pass', () => {
    const activeBiz = resolveActiveBusiness([salon1, salon2], null);
    const activeBranch = resolveActiveBranch(activeBiz, salon1Branches, {});

    expect(activeBiz?.id).toBe('salon-1');
    expect(activeBranch?.id).toBe('s1-b1');
  });

  it('never leaks Salon 1 branch when switching activeBusiness to Salon 2', () => {
    let prefs = EMPTY_WORKSPACE_PREFS;
    prefs = applyBusinessSelection(prefs, 'salon-1');
    prefs = applyBranchSelection(prefs, 'salon-1', 's1-b2');
    prefs = applyBranchSelection(prefs, 'salon-2', 's2-b2');

    // Switch to Salon 2
    prefs = applyBusinessSelection(prefs, 'salon-2');
    const activeBiz = resolveActiveBusiness([salon1, salon2], prefs.businessId);
    expect(activeBiz?.id).toBe('salon-2');

    // Even if a caller accidentally passes Salon 1's branches array before Salon 2's branches load,
    // resolveActiveBranch rejects foreign-tenant branches and returns null instead of 's1-b1' or 's1-b2'.
    const branchDuringTransition = resolveActiveBranch(
      activeBiz,
      salon1Branches,
      prefs.branchByBusiness,
    );
    expect(branchDuringTransition).toBeNull();

    // Once Salon 2's branches are present, it immediately selects Salon 2's remembered branch ('s2-b2').
    const branchAfterLoad = resolveActiveBranch(activeBiz, salon2Branches, prefs.branchByBusiness);
    expect(branchAfterLoad?.id).toBe('s2-b2');
  });

  it('falls back to index 0 when a stored businessId or branchId has been revoked', () => {
    const activeBiz = resolveActiveBusiness([salon1, salon2], 'revoked-salon-id');
    expect(activeBiz?.id).toBe('salon-1');

    const activeBranch = resolveActiveBranch(activeBiz, salon1Branches, {
      'salon-1': 'revoked-branch-id',
    });
    expect(activeBranch?.id).toBe('s1-b1');
  });

  it('isolates workspace preferences per userId in localStorage and honors invitation override', () => {
    const kalbePrefs = {
      businessId: salon2.id,
      branchByBusiness: { [salon1.id]: 's1-b2', [salon2.id]: 's2-b2' },
    };
    writeWorkspacePrefs('user-kalbe', kalbePrefs);

    // Different user on the same browser does not inherit Kalbe's preferences
    expect(readWorkspacePrefs('user-other')).toEqual(EMPTY_WORKSPACE_PREFS);

    // Kalbe's preferences round-trip cleanly
    expect(readWorkspacePrefs('user-kalbe')).toEqual(kalbePrefs);

    // If Kalbe accepts an invitation to Salon 3, overrideBusinessId wins while keeping branch map intact
    const afterInvite = readWorkspacePrefs('user-kalbe', salon3.id);
    expect(afterInvite.businessId).toBe('salon-3');
    expect(afterInvite.branchByBusiness).toEqual(kalbePrefs.branchByBusiness);
  });

  it('allows existing multi-business members into /partner/onboarding when mode=new', () => {
    expect(shouldRedirectFromOnboarding({ isLoading: false, businessCount: 2, mode: null })).toBe(
      true,
    );
    expect(shouldRedirectFromOnboarding({ isLoading: false, businessCount: 2, mode: 'new' })).toBe(
      false,
    );
    expect(shouldRedirectFromOnboarding({ isLoading: false, businessCount: 0, mode: null })).toBe(
      false,
    );
  });

  it('routes existing account login with intent=create-business directly to /partner/onboarding?mode=new', () => {
    expect(
      resolvePostLoginDestination({
        portal: 'partner',
        businessCount: 2,
        intent: 'create-business',
      }),
    ).toBe('/partner/onboarding?mode=new');

    expect(
      resolvePostLoginDestination({
        portal: 'partner',
        businessCount: 2,
        intent: null,
      }),
    ).toBe('/partner/dashboard');

    expect(
      resolvePostLoginDestination({
        portal: 'partner',
        businessCount: 0,
        intent: null,
      }),
    ).toBe('/partner/onboarding');
  });
});
