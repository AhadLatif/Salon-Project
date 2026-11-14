import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import { createFormControl } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, unwrap } from '@/lib/api-client';

vi.mock('@/features/rbac', () => ({
  useCapability: () => ({
    allowed: true,
    status: 'allowed',
    isOwner: true,
    reason: 'owner_bypass',
  }),
}));

import { AuthApiError } from '@/features/auth/api';
import { LOGIN_SERVER_TO_FORM } from '@/features/auth/login-form';
import { REGISTER_SERVER_TO_FORM } from '@/features/auth/register-form';
import type { LoginValues, RegisterValues } from '@/features/auth/schemas';
import {
  type ClientFormValues,
  SERVER_TO_FORM as CUSTOMER_SERVER_TO_FORM,
} from '@/features/customers/schema';
import { BasicDetailsTab } from '@/features/services/components/service-form/basic-details-tab';
import {
  parseBufferMinutes,
  resolveServiceFieldReveal,
  type ServiceFormValues,
  serviceFormSchema,
} from '@/features/services/schema';
import {
  applyServerValidationErrors,
  areStringSetsEqual,
  resolveEntityHydrationStrategy,
} from '../form-draft';

const currentDir = path.dirname(fileURLToPath(import.meta.url));

describe('Entity Hydration & Draft Preservation (FE-10)', () => {
  it('hydrates once per entity ID and switches to preserve-dirty on same-entity refetches', () => {
    expect(
      resolveEntityHydrationStrategy({
        isEditing: false,
        hydratedId: null,
        incomingId: null,
      }),
    ).toBe('none');

    // Initial load of customer A
    expect(
      resolveEntityHydrationStrategy({
        isEditing: true,
        hydratedId: null,
        incomingId: 'cust-a',
      }),
    ).toBe('initial-hydrate');

    // Background refetch of customer A (e.g. after archive/restore toggle or window focus)
    expect(
      resolveEntityHydrationStrategy({
        isEditing: true,
        hydratedId: 'cust-a',
        incomingId: 'cust-a',
      }),
    ).toBe('preserve-dirty');

    // Navigating directly from customer A to customer B
    expect(
      resolveEntityHydrationStrategy({
        isEditing: true,
        hydratedId: 'cust-a',
        incomingId: 'cust-b',
      }),
    ).toBe('initial-hydrate');
  });

  it('preserves dirty React Hook Form fields while updating clean fields during background reset', () => {
    const form = createFormControl<{ firstName: string; email: string }>({
      defaultValues: { firstName: '', email: '' },
    });
    // Subscribe to isDirty so React Hook Form tracks dirtyFields accurately
    const unsubscribe = form.subscribe({
      formState: { isDirty: true, dirtyFields: true },
      callback: () => {},
    });

    // 1. Initial hydration from server
    form.reset({ firstName: 'Amina', email: 'amina@old.com' });
    expect(form.getValues()).toEqual({ firstName: 'Amina', email: 'amina@old.com' });

    // 2. User edits firstName (dirty), leaves email untouched (clean)
    form.setValue('firstName', 'Amina Khan', { shouldDirty: true });
    expect(form.getValues('firstName')).toBe('Amina Khan');

    // 3. Background refetch arrives with updated email from server
    form.reset(
      { firstName: 'Amina', email: 'amina@updated.com' },
      { keepDirtyValues: true, keepErrors: true },
    );

    // Dirty field (`firstName`) MUST retain user draft; clean field (`email`) updates cleanly
    expect(form.getValues()).toEqual({
      firstName: 'Amina Khan',
      email: 'amina@updated.com',
    });

    unsubscribe();
  });

  it('compares assignment sets order-independently without false positives', () => {
    expect(areStringSetsEqual(new Set(['b1', 'b2']), new Set(['b2', 'b1']))).toBe(true);
    expect(areStringSetsEqual(new Set(['b1']), new Set(['b1', 'b2']))).toBe(false);
    expect(areStringSetsEqual(new Set(['b1', 'b3']), new Set(['b1', 'b2']))).toBe(false);
  });
});

describe('Service Extra-Time Disclosure & Hidden Error Reveal (FE-18)', () => {
  const validServiceBase: ServiceFormValues = {
    name: 'Balayage',
    categoryId: 'cat-hair',
    description: 'Hand-painted highlights',
    priceType: 'fixed',
    price: '120.00',
    durationMinutes: 90,
    bufferBeforeMinutes: 0,
    bufferAfterMinutes: 0,
    color: 'service-1',
    isBookable: true,
  };

  it('normalizes cleared extra-time buffer inputs to 0 instead of NaN so hidden empty buffers never block Save', () => {
    expect(parseBufferMinutes('')).toBe(0);
    expect(parseBufferMinutes('   ')).toBe(0);
    expect(parseBufferMinutes(null)).toBe(0);
    expect(parseBufferMinutes(undefined)).toBe(0);
    expect(parseBufferMinutes('15')).toBe(15);

    const parsed = serviceFormSchema.safeParse({
      ...validServiceBase,
      bufferBeforeMinutes: parseBufferMinutes(''),
      bufferAfterMinutes: parseBufferMinutes(''),
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects out-of-range buffer (>120) and >1000-char description and computes tab + disclosure reveal plan', () => {
    const badBuffer = serviceFormSchema.safeParse({
      ...validServiceBase,
      bufferBeforeMinutes: parseBufferMinutes('150'),
      description: 'x'.repeat(1001),
    });

    expect(badBuffer.success).toBe(false);
    if (!badBuffer.success) {
      const fieldErrors = badBuffer.error.flatten().fieldErrors;
      expect(fieldErrors.bufferBeforeMinutes?.[0]).toBe('Prep time cannot exceed 120 minutes');
      expect(fieldErrors.description?.[0]).toBe('Description cannot exceed 1000 characters');
    }

    // Submitting from 'online' tab with a collapsed invalid buffer must switch to 'basic',
    // expand `showExtraTime`, and target `#prep-mins` for focus.
    expect(resolveServiceFieldReveal(['bufferBeforeMinutes'])).toEqual({
      firstField: 'bufferBeforeMinutes',
      targetTab: 'basic',
      expandExtraTime: true,
      focusElementId: 'prep-mins',
    });

    expect(resolveServiceFieldReveal(['bufferAfterMinutes'])).toEqual({
      firstField: 'bufferAfterMinutes',
      targetTab: 'basic',
      expandExtraTime: true,
      focusElementId: 'clean-mins',
    });

    expect(resolveServiceFieldReveal(['isBookable'])).toEqual({
      firstField: 'isBookable',
      targetTab: 'online',
      expandExtraTime: false,
      focusElementId: 'service-online-booking-switch',
    });
  });

  const sampleCategories = [
    {
      id: 'cat-hair',
      businessId: 'biz-1',
      name: 'Hair',
      description: null,
      displayOrder: 1,
      isActive: true,
      createdAt: '2026-11-06T00:00:00.000Z',
      updatedAt: '2026-11-06T00:00:00.000Z',
    },
  ];

  it('keeps #service-extra-time-panel mounted with hidden attribute when collapsed and binds aria-invalid + aria-describedby', () => {
    const form = createFormControl<ServiceFormValues>({
      defaultValues: validServiceBase,
    });

    const collapsedHtml = renderToStaticMarkup(
      <BasicDetailsTab
        register={form.register}
        control={form.control}
        errors={{
          description: { type: 'max', message: 'Description cannot exceed 1000 characters' },
          bufferBeforeMinutes: { type: 'max', message: 'Prep time cannot exceed 120 minutes' },
        }}
        setValue={form.setValue}
        watchedName="Balayage"
        watchedDescription={'x'.repeat(1001)}
        watchedPriceType="fixed"
        watchedColor="service-1"
        watchedDuration={90}
        categories={sampleCategories}
        onOpenAddCategory={() => {}}
        showExtraTime={false}
        onToggleExtraTime={() => {}}
      />,
    );

    // Extra-time fields stay mounted in DOM while hidden so RHF preserves values & validation
    expect(collapsedHtml).toContain('id="service-extra-time-panel" hidden=""');
    expect(collapsedHtml).toContain('aria-expanded="false"');
    expect(collapsedHtml).toContain('aria-controls="service-extra-time-panel"');
    expect(collapsedHtml).toContain('id="prep-mins"');
    expect(collapsedHtml).toContain('aria-describedby="prep-mins-error"');
    expect(collapsedHtml).toContain('Prep time cannot exceed 120 minutes');
    expect(collapsedHtml).toContain('aria-describedby="service-desc-error"');
    expect(collapsedHtml).toContain('Description cannot exceed 1000 characters');

    const expandedHtml = renderToStaticMarkup(
      <BasicDetailsTab
        register={form.register}
        control={form.control}
        errors={{}}
        setValue={form.setValue}
        watchedName="Balayage"
        watchedDescription="Short summary"
        watchedPriceType="fixed"
        watchedColor="service-1"
        watchedDuration={90}
        categories={sampleCategories}
        onOpenAddCategory={() => {}}
        showExtraTime={true}
        onToggleExtraTime={() => {}}
      />,
    );

    expect(expandedHtml).not.toContain('id="service-extra-time-panel" hidden=""');
    expect(expandedHtml).toContain('aria-expanded="true"');
  });
});

describe('Forced-Colors Focus Cascade Specificity (FE-21)', () => {
  it('restores visible system outlines in @media (forced-colors: active) for every selector that resets outline: none', () => {
    const globalsCssPath = path.resolve(currentDir, '../../app/globals.css');
    const css = fs.readFileSync(globalsCssPath, 'utf8');

    const forcedColorsMatch = css.match(/@media\s*\(forced-colors:\s*active\)\s*\{([\s\S]*?)\n\}/);
    expect(forcedColorsMatch).not.toBeNull();
    const forcedColorsBlock = forcedColorsMatch?.[1] ?? '';

    // Must never reset outline to none inside forced-colors
    expect(forcedColorsBlock).not.toContain('outline: none');
    expect(forcedColorsBlock).toContain('outline: 2px solid Highlight');
    expect(forcedColorsBlock).toContain('outline: 3px double ButtonText');

    // Every high-specificity focus-reset selector in normal mode must appear in forced-colors
    const requiredSelectors = [
      ':focus-visible:not(input):not(textarea):not(select):not([role="combobox"])',
      ':focus-visible:not(input):not(textarea):not(select):not([role="combobox"])[aria-invalid="true"]',
      'input:focus-visible[aria-invalid="true"]',
      'textarea:focus-visible[aria-invalid="true"]',
      '[role="combobox"]:focus-visible',
      'input:focus',
      'textarea:focus',
      'select:focus',
    ];

    for (const selector of requiredSelectors) {
      expect(forcedColorsBlock).toContain(selector);
    }
  });
});

describe('AuthApiError Subclass & Whitelisted Server-to-Form Mapping (FE-28)', () => {
  it('preserves ApiError inheritance and unpacks both Record and Array validation details onto AuthApiError', () => {
    let thrownRecordErr: unknown;
    try {
      unwrap(
        {
          data: undefined,
          error: {
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Validation failed',
              details: { email: 'Invalid email address', password: 'Too short' },
            },
          },
          response: new Response(null, { status: 400 }),
        },
        AuthApiError,
      );
    } catch (err) {
      thrownRecordErr = err;
    }

    expect(thrownRecordErr).toBeInstanceOf(AuthApiError);
    expect(thrownRecordErr).toBeInstanceOf(ApiError);
    expect((thrownRecordErr as AuthApiError).status).toBe(400);
    expect((thrownRecordErr as AuthApiError).details).toEqual({
      email: 'Invalid email address',
      password: 'Too short',
    });

    let thrownArrayErr: unknown;
    try {
      unwrap(
        {
          data: undefined,
          error: {
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Validation failed',
              details: [{ path: ['firstName'], message: 'First name is required' }],
            },
          },
          response: new Response(null, { status: 422 }),
        },
        AuthApiError,
      );
    } catch (err) {
      thrownArrayErr = err;
    }

    expect(thrownArrayErr).toBeInstanceOf(AuthApiError);
    expect((thrownArrayErr as AuthApiError).details).toEqual({
      firstName: 'First name is required',
    });
  });

  it('maps whitelisted backend fields to typed RHF paths and routes unknown keys to root.server across Login, Register, and Customer forms', () => {
    const loginSetError = vi.fn();
    const loginResult = applyServerValidationErrors<LoginValues>({
      details: {
        email: 'Enter a valid email',
        rateLimitBucket: 'Too many attempts from IP',
      },
      serverToForm: LOGIN_SERVER_TO_FORM,
      setError: loginSetError,
    });

    expect(loginResult.mappedFields).toEqual(['email']);
    expect(loginResult.unmappedEntries).toEqual([
      { field: 'rateLimitBucket', message: 'Too many attempts from IP' },
    ]);
    expect(loginSetError).toHaveBeenCalledWith('email', {
      type: 'server',
      message: 'Enter a valid email',
    });
    expect(loginSetError).toHaveBeenCalledWith('root.server', {
      type: 'server',
      message: 'rateLimitBucket: Too many attempts from IP',
    });
    expect(loginSetError).not.toHaveBeenCalledWith('rateLimitBucket', expect.anything());

    const registerSetError = vi.fn();
    const registerResult = applyServerValidationErrors<RegisterValues>({
      details: {
        firstName: 'Required',
        password: 'Must contain uppercase',
      },
      serverToForm: REGISTER_SERVER_TO_FORM,
      setError: registerSetError,
    });

    expect(registerResult.mappedFields).toEqual(['firstName', 'password']);
    expect(registerResult.summaryMessage).toBe('Please resolve the highlighted field errors.');

    const customerSetError = vi.fn();
    const customerResult = applyServerValidationErrors<ClientFormValues>({
      details: {
        phoneNumber: 'Invalid E.164 number',
        businessId: 'Tenant mismatch',
      },
      serverToForm: CUSTOMER_SERVER_TO_FORM,
      setError: customerSetError,
    });

    expect(customerResult.mappedFields).toEqual(['phoneNumber']);
    expect(customerSetError).toHaveBeenCalledWith('phoneNumber', {
      type: 'server',
      message: 'Invalid E.164 number',
    });
    expect(customerSetError).toHaveBeenCalledWith('root.server', {
      type: 'server',
      message: 'businessId: Tenant mismatch',
    });
  });
});
