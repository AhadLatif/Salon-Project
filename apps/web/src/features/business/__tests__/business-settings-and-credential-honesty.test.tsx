import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PersonalDetailsCard } from '@/features/profile/components/personal-details-card';
import { StaffEmailSection } from '@/features/staff/components/staff-email-section';
import { partnerApi } from '@/lib/api-client';
import { BusinessApiError, updateBusiness } from '../api';
import { BusinessSettingsView } from '../components/business-settings-view';
import { PARTNER_NAVIGATION } from '../components/workspace-layout/partner-navigation.config';
import {
  buildSocialLinksPayload,
  businessSettingsSchema,
  normalizePhoneNumber,
  parseBusinessPhone,
} from '../settings-schema';

let mockCanUpdateBusiness = true;
let mockCanReadBusiness = true;
let mockTabParam: string | null = null;
let mockIsOwner = true;

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () => '/partner/settings',
  useSearchParams: () => new URLSearchParams(mockTabParam ? `tab=${mockTabParam}` : ''),
}));

vi.mock('@/features/auth/session', () => ({
  useSession: () => ({
    user: {
      id: 'user-1',
      firstName: 'Elena',
      lastName: 'Vance',
      fullName: 'Elena Vance',
      email: 'elena@salon.test',
      phone: '+15551234567',
    },
    portal: 'partner',
    updateUser: vi.fn(),
    partnerSession: {
      user: {
        id: 'user-1',
        fullName: 'Elena Vance',
        email: 'elena@salon.test',
      },
      status: 'authenticated',
    },
  }),
}));

vi.mock('@/features/business/context', () => ({
  useActiveBusiness: () => ({
    activeBusiness: {
      id: 'biz-1',
      name: 'Atelier Vance',
      slug: 'atelier-vance',
      status: 'active',
      email: 'hello@ateliervance.com',
      phoneNumber: '+15559876543',
      description: 'Bespoke hair & colour studio',
      socialLinks: { website: 'https://ateliervance.com', instagram: '@ateliervance' },
    },
    activeBranch: {
      id: 'branch-1',
      name: 'Soho Flagship',
      addressLine1: '100 Crosby Street',
      city: 'New York',
      countryCode: 'US',
      timezone: 'America/New_York',
      currency: 'USD',
    },
    setActiveBusiness: vi.fn(),
    refetchBusinesses: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock('@/features/rbac', async () => {
  const actual = await vi.importActual<typeof import('@/features/rbac')>('@/features/rbac');
  return {
    ...actual,
    useCapability: (policy: string) => ({
      allowed: policy === 'business.update' ? mockCanUpdateBusiness : true,
      status: 'allowed',
    }),
    useMyPermissions: () => ({
      data: {
        isOwner: mockIsOwner,
        permissions: mockCanUpdateBusiness
          ? ['business.read', 'business.update', 'branch.read', 'business.roles.manage']
          : mockCanReadBusiness
            ? ['business.read']
            : [],
      },
      isLoading: false,
      isError: false,
    }),
  };
});

vi.mock('@/features/staff/hooks', () => ({
  useResendStaffInvitation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCancelStaffInvitation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

describe('Post-Onboarding Business Settings & Credential Honesty (Artifact 06 / CHECKLIST-03)', () => {
  afterEach(() => {
    mockCanUpdateBusiness = true;
    mockTabParam = null;
    mockIsOwner = true;
    vi.restoreAllMocks();
  });

  it('un-stubs /partner/settings in PARTNER_NAVIGATION so owners and authorized members can navigate to Workspace Settings', () => {
    const settingsSection = PARTNER_NAVIGATION.find((s) => s.id === 'settings');
    expect(settingsSection).toBeDefined();
    expect(settingsSection?.href).toBe('/partner/settings');
    const settingsItem = settingsSection?.groups[0]?.items[0];
    expect(settingsItem?.href).toBe('/partner/settings');
    expect(settingsItem?.soon).toBeFalsy();
    expect(settingsItem?.comingSoon).toBeFalsy();
  });

  it('validates businessSettingsSchema, normalizes phone numbers to E.164, and sanitizes empty socialLinks to null', () => {
    expect(normalizePhoneNumber('+44', '07911 123456')).toBe('+447911123456');
    expect(parseBusinessPhone('+447911123456')).toEqual({
      countryCode: '+44',
      phoneNumber: '7911123456',
    });

    // Empty social links collapse to null so users can clear them via PATCH
    expect(buildSocialLinksPayload({ website: '  ', instagram: '', facebook: '' })).toBeNull();
    expect(
      buildSocialLinksPayload({
        website: ' https://ateliervance.com ',
        instagram: '@ateliervance',
        facebook: '',
      }),
    ).toEqual({
      website: 'https://ateliervance.com',
      instagram: '@ateliervance',
    });

    // Rejects invalid phone digits
    const invalid = businessSettingsSchema.safeParse({
      name: 'Atelier Vance',
      email: 'hello@ateliervance.com',
      countryCode: '+1',
      phoneNumber: '123',
      description: '',
    });
    expect(invalid.success).toBe(false);

    // Accepts valid business settings payload
    const valid = businessSettingsSchema.safeParse({
      name: 'Atelier Vance',
      email: 'hello@ateliervance.com',
      countryCode: '+1',
      phoneNumber: '555 987 6543',
      description: 'Updated description',
      website: 'https://ateliervance.com',
      instagram: '@ateliervance',
      facebook: '',
    });
    expect(valid.success).toBe(true);
  });

  it('updateBusiness dispatches PATCH /api/v1/businesses/{businessId} and preserves structured validation details on 400 error', async () => {
    const patchSpy = vi.spyOn(partnerApi, 'PATCH').mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          business: {
            id: 'biz-1',
            name: 'Atelier Vance Updated',
            slug: 'atelier-vance',
            status: 'active',
            email: 'hello@ateliervance.com',
            phoneNumber: '+15559876543',
            description: null,
            socialLinks: null,
          },
        },
      },
      response: new Response(null, { status: 200 }),
    } as never);

    const updated = await updateBusiness('biz-1', {
      name: 'Atelier Vance Updated',
      description: null,
      socialLinks: null,
    });

    expect(patchSpy).toHaveBeenCalledWith('/api/v1/businesses/{businessId}', {
      params: { path: { businessId: 'biz-1' } },
      body: {
        name: 'Atelier Vance Updated',
        description: null,
        socialLinks: null,
      },
    });
    expect(updated.name).toBe('Atelier Vance Updated');

    // Verify 400 validation error preserves field details
    patchSpy.mockResolvedValueOnce({
      error: {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid update business data',
          details: { email: 'Invalid email address' },
        },
      },
      response: new Response(null, { status: 400 }),
    } as never);

    await expect(updateBusiness('biz-1', { email: 'bad' })).rejects.toThrow(BusinessApiError);
  });

  it('BusinessSettingsView renders non-repetitive Settings Hub, consolidates Personal & Security tabs, and enforces business tab permissions cleanly', () => {
    const queryClient = new QueryClient();

    // 1. Default /partner/settings renders non-repetitive Workspace + Personal settings tiles
    mockTabParam = null;
    mockCanReadBusiness = true;
    mockCanUpdateBusiness = true;
    mockIsOwner = true;
    const hubHtml = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <BusinessSettingsView />
      </QueryClientProvider>,
    );
    expect(hubHtml).toContain('aria-label="Breadcrumb"');
    expect(hubHtml).toContain('href="/partner/dashboard"');
    expect(hubHtml).toContain('Workspace settings');
    expect(hubHtml).toContain('Business profile');
    expect(hubHtml).toContain('Personal profile');
    expect(hubHtml).toContain('Account security');
    expect(hubHtml).toContain('href="/partner/settings?tab=business"');
    expect(hubHtml).toContain('href="/partner/settings?tab=personal"');
    expect(hubHtml).toContain('href="/partner/settings?tab=security"');
    expect(hubHtml).not.toContain('Locations &amp; regional');
    expect(hubHtml).not.toContain('Locations &amp; hours');
    expect(hubHtml).not.toContain('Roles &amp; permissions');
    expect(hubHtml).not.toContain('href="/partner/branch"');
    expect(hubHtml).not.toContain('href="/partner/roles"');
    expect(hubHtml).not.toContain('Coming soon');

    // 2. ?tab=business opens editable form for business.update holders with unified sidebar nav
    mockTabParam = 'business';
    mockCanUpdateBusiness = true;
    const editableHtml = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <BusinessSettingsView />
      </QueryClientProvider>,
    );
    expect(editableHtml).toContain('Atelier Vance');
    expect(editableHtml).toContain('Save changes');
    expect(editableHtml).toContain('href="/partner/settings"');
    expect(editableHtml).toContain('aria-label="Workspace settings navigation"');
    expect(editableHtml).not.toContain('Read-only access');

    // 3. Degrades to read-only for business.read-only members on ?tab=business
    mockCanUpdateBusiness = false;
    mockIsOwner = false;
    const readOnlyHtml = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <BusinessSettingsView />
      </QueryClientProvider>,
    );
    expect(readOnlyHtml).toContain('Read-only access');
    expect(readOnlyHtml).not.toContain('Save changes');

    // 4. ?tab=personal renders PersonalDetailsCard without Read-only access even for non-admin staff
    mockTabParam = 'personal';
    mockCanReadBusiness = false;
    mockCanUpdateBusiness = false;
    const personalTabHtml = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <BusinessSettingsView />
      </QueryClientProvider>,
    );
    expect(personalTabHtml).toContain('Primary credential');
    expect(personalTabHtml).toContain('elena@salon.test');
    expect(personalTabHtml).not.toContain('Read-only access');

    // 5. ?tab=security renders AccountSecurityCard inside Settings
    mockTabParam = 'security';
    const securityTabHtml = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <BusinessSettingsView />
      </QueryClientProvider>,
    );
    expect(securityTabHtml).toContain('Account security');
    expect(securityTabHtml).not.toContain('Read-only access');

    // 6. Non-privileged user visiting ?tab=business directly sees restricted message + link to Personal profile
    mockTabParam = 'business';
    const restrictedBusinessHtml = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <BusinessSettingsView />
      </QueryClientProvider>,
    );
    expect(restrictedBusinessHtml).toContain('Restricted setting');
    expect(restrictedBusinessHtml).toContain('href="/partner/settings?tab=personal"');
  });

  it('PersonalDetailsCard and StaffEmailSection render clear explanations for locked login email without circular dead-end instructions', () => {
    const personalHtml = renderToStaticMarkup(<PersonalDetailsCard />);
    expect(personalHtml).toContain('Primary credential');
    expect(personalHtml).toContain(
      'Your login email is verified at registration and used to authenticate',
    );

    const staffEmailHtml = renderToStaticMarkup(
      <StaffEmailSection
        register={(() => ({})) as never}
        setValue={vi.fn() as never}
        errors={{}}
        isEditing={true}
        displayName="Sarah Jenkins"
        member={
          {
            id: 'staff-1',
            email: 'sarah@salon.test',
            invitationStatus: 'active',
          } as never
        }
      />,
    );

    // Must not contain the circular instruction telling users to edit email in My Profile > Personal Info
    expect(staffEmailHtml).not.toContain('My Profile &gt; Personal Info');
    expect(staffEmailHtml).toContain('tied to the team member');
  });
});
