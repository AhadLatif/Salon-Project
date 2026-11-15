import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getActiveBranchId,
  getActiveBusinessId,
  setActiveBranchId,
  setActiveBusinessId,
} from '../../../lib/api-client';
import { ONBOARDING_DRAFT_STORAGE_KEY, teardownSessionCache } from '../session-teardown';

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

describe('teardownSessionCache', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    localStorage.clear();
    setActiveBusinessId('test-biz-initial');
    setActiveBranchId('test-branch-initial');
  });

  it('cancels in-flight queries and wipes the query cache', async () => {
    const cancelSpy = vi.spyOn(queryClient, 'cancelQueries');
    const clearSpy = vi.spyOn(queryClient, 'clear');

    // Populate a sample query
    queryClient.setQueryData(['test-query'], { data: 'stale-user-data' });
    expect(queryClient.getQueryData(['test-query'])).toEqual({ data: 'stale-user-data' });

    await teardownSessionCache(queryClient);

    expect(cancelSpy).toHaveBeenCalledOnce();
    expect(clearSpy).toHaveBeenCalledOnce();
    expect(queryClient.getQueryData(['test-query'])).toBeUndefined();
  });

  it('clears partner tenant IDs and removes onboarding draft when clearPartnerTenant is true', async () => {
    localStorage.setItem(ONBOARDING_DRAFT_STORAGE_KEY, JSON.stringify({ draft: 'in-progress' }));

    await teardownSessionCache(queryClient, { clearPartnerTenant: true });

    expect(getActiveBusinessId()).toBeNull();
    expect(getActiveBranchId()).toBeNull();
    expect(localStorage.getItem(ONBOARDING_DRAFT_STORAGE_KEY)).toBeNull();
  });

  it('sets nextBusinessId and clears branchId and onboarding draft when nextBusinessId is provided', async () => {
    localStorage.setItem(ONBOARDING_DRAFT_STORAGE_KEY, JSON.stringify({ draft: 'in-progress' }));

    await teardownSessionCache(queryClient, { nextBusinessId: 'invited-biz-456' });

    expect(getActiveBusinessId()).toBe('invited-biz-456');
    expect(getActiveBranchId()).toBeNull();
    expect(localStorage.getItem(ONBOARDING_DRAFT_STORAGE_KEY)).toBeNull();
  });

  it('leaves tenant IDs untouched when neither clearPartnerTenant nor nextBusinessId is specified (B2C client logout)', async () => {
    await teardownSessionCache(queryClient, { clearPartnerTenant: false });

    // Business ID remains untouched for client-only actions
    expect(getActiveBusinessId()).toBe('test-biz-initial');
    expect(getActiveBranchId()).toBe('test-branch-initial');
  });

  it('is resilient when cancelQueries rejects', async () => {
    vi.spyOn(queryClient, 'cancelQueries').mockRejectedValueOnce(
      new Error('Network teardown failure'),
    );
    const clearSpy = vi.spyOn(queryClient, 'clear');

    await expect(teardownSessionCache(queryClient)).resolves.not.toThrow();
    expect(clearSpy).toHaveBeenCalledOnce();
  });
});
