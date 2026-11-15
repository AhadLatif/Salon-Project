import { renderToStaticMarkup } from 'react-dom/server';
import { createFormControl } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import { CustomerAddressesTab } from '../components/customer-form/customer-addresses-tab';
import { CustomerEmergencyTab } from '../components/customer-form/customer-emergency-tab';
import { CustomerProfileTab } from '../components/customer-form/customer-profile-tab';
import { CustomerSettingsTab } from '../components/customer-form/customer-settings-tab';
import {
  buildCreateCustomerPayload,
  buildUpdateCustomerPayload,
  type ClientFormValues,
  clientCustomerSchema,
  DEFAULT_CUSTOMER_VALUES,
} from '../schema';

describe('Customer Persistence & PATCH Clearing Contract (FE-09, FE-11)', () => {
  it('disables unpersisted fields/tabs with explicit Soon context while keeping supported fields enabled (FE-09)', () => {
    const form = createFormControl<ClientFormValues>({
      defaultValues: DEFAULT_CUSTOMER_VALUES,
    });

    const addressesHtml = renderToStaticMarkup(<CustomerAddressesTab register={form.register} />);
    expect(addressesHtml).toContain('<fieldset disabled=""');

    const emergencyHtml = renderToStaticMarkup(<CustomerEmergencyTab register={form.register} />);
    expect(emergencyHtml).toContain('<fieldset disabled=""');

    const profileHtml = renderToStaticMarkup(
      <CustomerProfileTab
        register={form.register}
        control={form.control}
        errors={{}}
        watchedFirstName="Amina"
        watchedLastName="Tariq"
      />,
    );
    const firstNameInput = profileHtml.match(/<input[^>]*id="client-first-name"[^>]*>/)?.[0] ?? '';
    expect(firstNameInput).not.toContain('disabled=""');

    const settingsHtml = renderToStaticMarkup(
      <CustomerSettingsTab
        register={form.register}
        isEditing={true}
        notes={[]}
        isLoadingNotes={false}
        isNotesError={true}
        onRetryNotes={() => {}}
        newNote=""
        onNewNoteChange={() => {}}
        onAddNote={() => {}}
        isAddingNote={false}
        onDeleteNote={() => {}}
      />,
    );

    const checkboxes = settingsHtml.match(/<input[^>]*type="checkbox"[^>]*>/g) ?? [];
    const marketingCheckbox = checkboxes.find((tag) => tag.includes('name="marketingOptIn"')) ?? '';
    const remindersCheckbox =
      checkboxes.find((tag) => tag.includes('aria-label="Booking notifications and reminders"')) ??
      '';
    expect(marketingCheckbox).not.toContain('disabled=""');
    expect(remindersCheckbox).toContain('disabled=""');

    // Failed notes load must render retryable alert instead of misleading empty state
    expect(settingsHtml).toContain('Unable to load stylist notes.');
    expect(settingsHtml).not.toContain('No stylist notes recorded yet.');
  });

  it('omits blank optional fields on create and never leaks unsupported form fields (FE-09, FE-11)', () => {
    const payload = buildCreateCustomerPayload({
      ...DEFAULT_CUSTOMER_VALUES,
      firstName: '  Sara  ',
      lastName: '   ',
      email: '',
      countryCode: '+92',
      phoneNumber: '0300 123-4567',
      dateOfBirth: '',
      gender: '',
      pronouns: 'she/her',
      addressLine1: '123 Fake St',
      emergencyName: 'John Doe',
      marketingOptIn: false,
      appointmentReminders: true,
    });

    expect(payload).toEqual({
      firstName: 'Sara',
      lastName: undefined,
      email: undefined,
      phoneNumber: '+923001234567',
      gender: undefined,
      dateOfBirth: undefined,
      marketingOptIn: false,
    });
    expect('pronouns' in payload).toBe(false);
    expect('addressLine1' in payload).toBe(false);
    expect('emergencyName' in payload).toBe(false);
    expect('appointmentReminders' in payload).toBe(false);
  });

  it('sends explicit null for cleared nullable PATCH fields, omits already-null untouched fields, and resets non-nullable gender safely (FE-11)', () => {
    const existing = {
      lastName: 'Khan',
      email: 'sara@example.com',
      phoneNumber: '+12125550199',
      dateOfBirth: null,
      gender: 'female' as const,
    };

    // User clears email and lastName, keeps phoneNumber, leaves dateOfBirth untouched (was already null), clears gender
    const patch = buildUpdateCustomerPayload(
      {
        ...DEFAULT_CUSTOMER_VALUES,
        firstName: 'Sara',
        lastName: '',
        email: '',
        countryCode: '+1',
        phoneNumber: '2125550199',
        dateOfBirth: '',
        gender: '',
        marketingOptIn: true,
      },
      existing,
    );

    expect(patch).toEqual({
      firstName: 'Sara',
      lastName: null,
      email: null,
      phoneNumber: '+12125550199',
      dateOfBirth: undefined,
      gender: 'prefer_not_to_say',
      marketingOptIn: true,
    });
  });

  it('allows contact-less walk-in profiles and enforces real calendar dates in clientCustomerSchema (FE-11)', () => {
    const bothCleared = clientCustomerSchema.safeParse({
      ...DEFAULT_CUSTOMER_VALUES,
      firstName: 'Sara',
      email: '   ',
      phoneNumber: '',
    });
    expect(bothCleared.success).toBe(true);

    const impossibleDate = clientCustomerSchema.safeParse({
      ...DEFAULT_CUSTOMER_VALUES,
      firstName: 'Sara',
      email: 'sara@example.com',
      dateOfBirth: '2026-02-31',
    });
    expect(impossibleDate.success).toBe(false);

    const validLeapDate = clientCustomerSchema.safeParse({
      ...DEFAULT_CUSTOMER_VALUES,
      firstName: 'Sara',
      email: 'sara@example.com',
      dateOfBirth: '2024-02-29',
    });
    expect(validLeapDate.success).toBe(true);
  });
});
