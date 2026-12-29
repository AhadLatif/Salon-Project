import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { partnerApi, setPortalAccessToken } from '@/lib/api-client';
import { completeBusinessOnboarding, createBranchLocation, OnboardingApiError } from '../api';
import { StepLaunchSummary } from '../components/step-launch-summary';
import { StepLocationSimple } from '../components/step-location-simple';
import {
  DEFAULT_OPENING_HOURS,
  type OnboardingFormData,
  type OnboardingLaunchCheckpoint,
} from '../types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

vi.mock('@/features/auth/session', () => ({
  useSession: () => ({
    user: { id: 'user-1' },
    partnerSession: {
      user: { id: 'user-1', fullName: 'Elena Vance', email: 'elena@salon.test' },
      status: 'authenticated',
    },
    clientSession: { user: null, status: 'unauthenticated' },
  }),
}));

vi.mock('@/features/business/context', () => ({
  useActiveBusiness: () => ({
    refetchBusinesses: vi.fn().mockResolvedValue(undefined),
    setActiveBusiness: vi.fn(),
  }),
}));

describe('Onboarding Location Honesty & Resumable Launch (FE-16 & FE-17)', () => {
  beforeEach(() => {
    setPortalAccessToken('partner', 'valid-partner-jwt');
  });

  afterEach(() => {
    setPortalAccessToken('partner', null);
    vi.restoreAllMocks();
  });

  it('FE-16: StepLocationSimple has no hardcoded Soho/NY addresses and renders required address fields', () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <StepLocationSimple
          defaultSalonName="Atelier Vance"
          initialData={{
            name: 'Atelier Vance (Main)',
            addressLine1: '',
            city: '',
            countryCode: 'US',
            timezone: 'America/New_York',
            currency: 'USD',
            openingHours: DEFAULT_OPENING_HOURS,
          }}
          onNext={vi.fn()}
          onBack={vi.fn()}
        />
      </QueryClientProvider>,
    );

    // Must not contain fabricated Soho/Broadway strings
    expect(html).not.toContain('452 Broadway');
    expect(html).not.toContain('78 Grand Street');
    // Required manual inputs for street address, city, country, timezone, and currency
    expect(html).toContain('Street address');
    expect(html).toContain('City');
    expect(html).toContain('Country');
    expect(html).toContain('Branch timezone');
    expect(html).toContain('Currency');
  });

  it('FE-16: createBranchLocation rejects missing addressLine1 or city instead of silently substituting 1 Main St / New York', async () => {
    await expect(
      createBranchLocation('biz-1', {
        name: 'Main Studio',
        addressLine1: '   ',
        city: 'London',
        countryCode: 'GB',
        timezone: 'Europe/London',
        currency: 'GBP',
        openingHours: DEFAULT_OPENING_HOURS,
      }),
    ).rejects.toThrow(OnboardingApiError);

    await expect(
      createBranchLocation('biz-1', {
        name: 'Main Studio',
        addressLine1: '221B Baker Street',
        city: '',
        countryCode: 'GB',
        timezone: 'Europe/London',
        currency: 'GBP',
        openingHours: DEFAULT_OPENING_HOURS,
      }),
    ).rejects.toThrow(/street address and city are required/i);
  });

  it('includes a confirmed first-branch pin only for the address it belongs to', async () => {
    const post = vi.spyOn(partnerApi, 'POST').mockResolvedValue({
      response: { ok: true },
      data: { success: true, data: { branch: { id: 'branch-1', name: 'Main' } } },
    } as Awaited<ReturnType<typeof partnerApi.POST>>);
    const branch = {
      name: 'Main',
      addressLine1: 'MM Alam Road',
      city: 'Lahore',
      countryCode: 'PK',
      timezone: 'Asia/Karachi',
      currency: 'PKR',
      openingHours: DEFAULT_OPENING_HOURS,
      confirmedPin: {
        addressKey: JSON.stringify(['MM Alam Road', 'lahore', 'PK']),
        point: { latitude: 31.52, longitude: 74.36 },
      },
    };
    await createBranchLocation('biz-1', branch);
    expect(post).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.objectContaining({
        body: expect.objectContaining({
          city: 'Lahore',
          latitude: '31.520000',
          longitude: '74.360000',
        }),
      }),
    );
    await createBranchLocation('biz-1', { ...branch, addressLine1: 'Liberty Market' });
    expect(post.mock.lastCall?.[1]?.body).not.toHaveProperty('latitude');
    expect(post.mock.lastCall?.[1]?.body).not.toHaveProperty('longitude');
  });

  it('FE-17: completeBusinessOnboarding checkpoints progress and reuses created business & branch on retry without duplicating records', async () => {
    let createBusinessCalls = 0;
    let createBranchCalls = 0;
    let createCategoryCalls = 0;
    let balayageAttempts = 0;

    vi.spyOn(partnerApi, 'POST').mockImplementation((async (
      path: string,
      init?: { body?: Record<string, unknown> },
    ) => {
      if (path === '/api/v1/businesses') {
        createBusinessCalls += 1;
        return {
          data: {
            success: true,
            data: {
              business: {
                id: 'biz-created-once',
                name: 'Atelier Vance',
                slug: 'atelier-vance',
                status: 'active',
                phoneNumber: '+15551234567',
                email: 'elena@salon.test',
                description: null,
                socialLinks: null,
              },
            },
          },
          response: new Response(null, { status: 201 }),
        };
      }

      if (path === '/api/v1/businesses/{id}/branches') {
        createBranchCalls += 1;
        return {
          data: {
            success: true,
            data: { branch: { id: 'branch-created-once', name: 'Atelier Vance (Main)' } },
          },
          response: new Response(null, { status: 201 }),
        };
      }

      if (path === '/api/v1/businesses/{id}/service-categories') {
        createCategoryCalls += 1;
        return {
          data: {
            success: true,
            data: { category: { id: 'cat-created-once', name: 'General Services' } },
          },
          response: new Response(null, { status: 201 }),
        };
      }

      if (path === '/api/v1/businesses/{id}/services') {
        const srvName = String(init?.body?.name ?? '');
        if (srvName === 'Balayage') {
          balayageAttempts += 1;
          if (balayageAttempts === 1) {
            return {
              error: {
                error: { code: 'INTERNAL_ERROR', message: 'Temporary database contention' },
              },
              response: new Response(null, { status: 500 }),
            };
          }
        }
        return {
          data: {
            success: true,
            data: { service: { id: `srv-${srvName}`, name: srvName } },
          },
          response: new Response(null, { status: 201 }),
        };
      }

      throw new Error(`Unexpected path: ${path}`);
    }) as never);

    let latestCheckpoint: OnboardingLaunchCheckpoint = {};
    const baseData: OnboardingFormData = {
      business: {
        name: 'Atelier Vance',
        slug: 'atelier-vance',
        category: 'hair_salon',
        additionalCategories: [],
        phoneNumber: '+15551234567',
        email: 'elena@salon.test',
      },
      branch: {
        name: 'Atelier Vance (Main)',
        addressLine1: '100 Crosby Street',
        city: 'New York',
        state: 'NY',
        postalCode: '10012',
        countryCode: 'US',
        timezone: 'America/New_York',
        currency: 'USD',
        openingHours: DEFAULT_OPENING_HOURS,
      },
      services: [
        { name: 'Signature Cut', categoryName: 'Hair', durationMinutes: 60, price: '85.00' },
        { name: 'Balayage', categoryName: 'Color', durationMinutes: 120, price: '220.00' },
      ],
      teamSize: 'small',
    };

    // Attempt 1: Business, Branch, Category, and 'Signature Cut' succeed; 'Balayage' fails
    const attempt1 = await completeBusinessOnboarding(baseData, 'elena@salon.test', (cp) => {
      latestCheckpoint = cp;
    });

    expect(createBusinessCalls).toBe(1);
    expect(createBranchCalls).toBe(1);
    expect(createCategoryCalls).toBe(1);
    expect(attempt1.failedServices).toHaveLength(1);
    expect(attempt1.failedServices[0]?.name).toBe('Balayage');
    expect(latestCheckpoint.business?.id).toBe('biz-created-once');
    expect(latestCheckpoint.branchId).toBe('branch-created-once');
    expect(latestCheckpoint.categoryId).toBe('cat-created-once');
    expect(latestCheckpoint.createdServiceNames).toEqual(['Signature Cut']);

    // Attempt 2: Retry with checkpoint — must NOT call POST /businesses, /branches, /service-categories, or recreate 'Signature Cut'
    const attempt2 = await completeBusinessOnboarding(
      { ...baseData, checkpoint: latestCheckpoint },
      'elena@salon.test',
      (cp) => {
        latestCheckpoint = cp;
      },
    );

    expect(createBusinessCalls).toBe(1);
    expect(createBranchCalls).toBe(1);
    expect(createCategoryCalls).toBe(1);
    expect(attempt2.failedServices).toHaveLength(0);
    expect(latestCheckpoint.createdServiceNames).toEqual(['Signature Cut', 'Balayage']);
  });

  it('FE-16 & FE-17: StepLaunchSummary warns when address is incomplete and offers Set location action', () => {
    const html = renderToStaticMarkup(
      <StepLaunchSummary
        formData={{
          business: {
            name: 'Studio One',
            slug: 'studio-one',
            category: 'hair_salon',
            phoneNumber: '+15551234567',
            email: 'elena@salon.test',
          },
          branch: {
            name: 'Studio One (Main)',
            addressLine1: '',
            city: '',
            countryCode: 'US',
            timezone: 'America/New_York',
            currency: 'USD',
            openingHours: DEFAULT_OPENING_HOURS,
          },
          services: [],
          teamSize: 'solo',
          checkpoint: {
            business: {
              id: 'biz-saved-1',
              name: 'Studio One',
              slug: 'studio-one',
              status: 'active',
              phoneNumber: '+15551234567',
              email: 'elena@salon.test',
              description: null,
              socialLinks: null,
            },
          },
        }}
        onBack={vi.fn()}
        onEditLocation={vi.fn()}
      />,
    );

    expect(html).toContain('Address required');
    expect(html).toContain('City required');
    expect(html).toContain('Business checkpoint saved');
  });
});
