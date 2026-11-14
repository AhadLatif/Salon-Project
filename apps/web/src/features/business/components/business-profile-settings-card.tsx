'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@salon/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { type FieldPath, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useSession } from '@/features/auth/session';
import { applyServerValidationErrors, resolveEntityHydrationStrategy } from '@/lib/form-draft';
import { BusinessApiError, businessKeys, updateBusiness } from '../api';
import { useActiveBusiness } from '../context';
import {
  type BusinessSettingsFormValues,
  buildSocialLinksPayload,
  businessSettingsSchema,
  COUNTRY_CODES,
  normalizePhoneNumber,
  parseBusinessPhone,
} from '../settings-schema';

const SERVER_TO_FORM: ReadonlyMap<string, FieldPath<BusinessSettingsFormValues>> = new Map([
  ['name', 'name'],
  ['email', 'email'],
  ['phoneNumber', 'phoneNumber'],
  ['description', 'description'],
  ['socialLinks.website', 'website'],
  ['socialLinks.instagram', 'instagram'],
  ['socialLinks.facebook', 'facebook'],
]);

interface BusinessProfileSettingsCardProps {
  isReadOnly: boolean;
}

export function BusinessProfileSettingsCard({ isReadOnly }: BusinessProfileSettingsCardProps) {
  const queryClient = useQueryClient();
  const { partnerSession } = useSession();
  const { activeBusiness, setActiveBusiness, refetchBusinesses } = useActiveBusiness();

  const [serverError, setServerError] = useState<string | null>(null);
  const hydratedBusinessIdRef = useRef<string | null>(null);

  const initialPhone = parseBusinessPhone(activeBusiness?.phoneNumber);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<BusinessSettingsFormValues>({
    resolver: zodResolver(businessSettingsSchema),
    mode: 'onBlur',
    defaultValues: {
      name: activeBusiness?.name ?? '',
      email: activeBusiness?.email ?? '',
      countryCode: initialPhone.countryCode,
      phoneNumber: initialPhone.phoneNumber,
      description: activeBusiness?.description ?? '',
      website: activeBusiness?.socialLinks?.website ?? '',
      instagram: activeBusiness?.socialLinks?.instagram ?? '',
      facebook: activeBusiness?.socialLinks?.facebook ?? '',
    },
  });

  useEffect(() => {
    const strategy = resolveEntityHydrationStrategy({
      isEditing: true,
      hydratedId: hydratedBusinessIdRef.current,
      incomingId: activeBusiness?.id,
    });
    if (!activeBusiness) return;

    const parsed = parseBusinessPhone(activeBusiness.phoneNumber);
    const nextValues: BusinessSettingsFormValues = {
      name: activeBusiness.name ?? '',
      email: activeBusiness.email ?? '',
      countryCode: parsed.countryCode,
      phoneNumber: parsed.phoneNumber,
      description: activeBusiness.description ?? '',
      website: activeBusiness.socialLinks?.website ?? '',
      instagram: activeBusiness.socialLinks?.instagram ?? '',
      facebook: activeBusiness.socialLinks?.facebook ?? '',
    };

    if (strategy === 'initial-hydrate') {
      hydratedBusinessIdRef.current = activeBusiness.id;
      reset(nextValues);
    } else if (strategy === 'preserve-dirty') {
      reset(nextValues, { keepDirtyValues: true, keepErrors: true });
    }
  }, [activeBusiness, reset]);

  const selectedCountryCode = watch('countryCode');

  async function onSubmit(values: BusinessSettingsFormValues) {
    if (!activeBusiness || isReadOnly) return;
    setServerError(null);

    const normalizedPhone = normalizePhoneNumber(values.countryCode, values.phoneNumber);
    if (!normalizedPhone) {
      setError('phoneNumber', {
        type: 'manual',
        message: 'Enter a valid phone number in international format',
      });
      return;
    }

    const socialLinks = buildSocialLinksPayload({
      website: values.website,
      instagram: values.instagram,
      facebook: values.facebook,
    });

    try {
      const updated = await updateBusiness(activeBusiness.id, {
        name: values.name.trim(),
        email: values.email.trim(),
        phoneNumber: normalizedPhone,
        description: values.description?.trim() ? values.description.trim() : null,
        socialLinks,
      });

      setActiveBusiness(updated);
      const userId = partnerSession.user?.id;
      await Promise.all([
        refetchBusinesses(),
        queryClient.invalidateQueries({ queryKey: businessKeys.mine(userId) }),
        queryClient.invalidateQueries({
          queryKey: businessKeys.detail(userId, activeBusiness.id),
        }),
      ]);

      const refreshedPhone = parseBusinessPhone(updated.phoneNumber);
      reset({
        name: updated.name,
        email: updated.email ?? '',
        countryCode: refreshedPhone.countryCode,
        phoneNumber: refreshedPhone.phoneNumber,
        description: updated.description ?? '',
        website: updated.socialLinks?.website ?? '',
        instagram: updated.socialLinks?.instagram ?? '',
        facebook: updated.socialLinks?.facebook ?? '',
      });

      toast.success('Workspace settings saved', {
        description: 'Your salon profile and contact details have been updated.',
      });
    } catch (err) {
      if (err instanceof BusinessApiError) {
        const mapped = applyServerValidationErrors({
          details: err.details,
          serverToForm: SERVER_TO_FORM,
          setError,
        });
        if (mapped.summaryMessage) {
          setServerError(mapped.summaryMessage);
        } else if (mapped.mappedFields.length === 0) {
          setServerError(err.message);
        }
      } else {
        setServerError(err instanceof Error ? err.message : 'Failed to update business settings.');
      }
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="rounded-card border border-border bg-surface p-6 sm:p-8 shadow-sm space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
        <div>
          <h2 className="text-base font-bold text-primary">Business profile & contact</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Public salon name, contact details, and social channels for your business.
          </p>
        </div>
        {activeBusiness?.slug && (
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-surface-faded border border-border px-3 py-1 text-2xs font-mono text-muted-foreground">
            salon.com/{activeBusiness.slug}
          </span>
        )}
      </div>

      {serverError && (
        <div
          role="alert"
          className="rounded-input border border-danger/30 bg-danger-subtle p-3.5 text-xs font-medium text-danger"
        >
          {serverError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="business-name" className="text-xs font-semibold text-primary">
            Business name <span className="text-danger">*</span>
          </label>
          <Input
            id="business-name"
            type="text"
            disabled={isReadOnly || isSubmitting}
            aria-invalid={Boolean(errors.name)}
            className="rounded-input text-xs h-10"
            placeholder="e.g. Atelier Vance"
            {...register('name')}
          />
          {errors.name && (
            <p role="alert" className="text-xs text-danger">
              {errors.name.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="business-email" className="text-xs font-semibold text-primary">
            Business email <span className="text-danger">*</span>
          </label>
          <Input
            id="business-email"
            type="email"
            disabled={isReadOnly || isSubmitting}
            aria-invalid={Boolean(errors.email)}
            className="rounded-input text-xs h-10"
            placeholder="hello@salon.com"
            {...register('email')}
          />
          {errors.email && (
            <p role="alert" className="text-xs text-danger">
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="business-phone" className="text-xs font-semibold text-primary">
            Business phone <span className="text-danger">*</span>
          </label>
          <div className="flex gap-2">
            <div className="w-28 shrink-0">
              <Select
                disabled={isReadOnly || isSubmitting}
                value={selectedCountryCode}
                onValueChange={(val) =>
                  setValue('countryCode', val, { shouldDirty: true, shouldValidate: true })
                }
              >
                <SelectTrigger className="rounded-input text-xs h-10">
                  <SelectValue placeholder="Code" />
                </SelectTrigger>
                <SelectContent className="max-h-56">
                  {COUNTRY_CODES.map((item) => (
                    <SelectItem key={item.code} value={item.code} className="text-xs">
                      <span>{item.code}</span>
                      <span className="text-muted-foreground text-2xs ml-1.5">
                        ({item.country})
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <Input
                id="business-phone"
                type="tel"
                disabled={isReadOnly || isSubmitting}
                aria-invalid={Boolean(errors.phoneNumber)}
                className="rounded-input text-xs h-10"
                placeholder="555 123 4567"
                {...register('phoneNumber')}
              />
            </div>
          </div>
          {errors.phoneNumber && (
            <p role="alert" className="text-xs text-danger">
              {errors.phoneNumber.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="business-description" className="text-xs font-semibold text-primary">
            Business description
          </label>
          <Textarea
            id="business-description"
            rows={3}
            disabled={isReadOnly || isSubmitting}
            aria-invalid={Boolean(errors.description)}
            className="rounded-input text-xs"
            placeholder="Describe your salon specialties, atmosphere, and client experience..."
            {...register('description')}
          />
          {errors.description && (
            <p role="alert" className="text-xs text-danger">
              {errors.description.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="business-website" className="text-xs font-semibold text-primary">
            Website URL
          </label>
          <Input
            id="business-website"
            type="url"
            disabled={isReadOnly || isSubmitting}
            aria-invalid={Boolean(errors.website)}
            className="rounded-input text-xs h-10"
            placeholder="https://www.yoursalon.com"
            {...register('website')}
          />
          {errors.website && (
            <p role="alert" className="text-xs text-danger">
              {errors.website.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="business-instagram" className="text-xs font-semibold text-primary">
            Instagram handle or URL
          </label>
          <Input
            id="business-instagram"
            type="text"
            disabled={isReadOnly || isSubmitting}
            aria-invalid={Boolean(errors.instagram)}
            className="rounded-input text-xs h-10"
            placeholder="@yoursalon"
            {...register('instagram')}
          />
          {errors.instagram && (
            <p role="alert" className="text-xs text-danger">
              {errors.instagram.message}
            </p>
          )}
        </div>
      </div>

      {!isReadOnly && (
        <div className="pt-4 border-t border-border flex items-center justify-end">
          <Button
            type="submit"
            disabled={isSubmitting || !isDirty}
            className="rounded-btn font-semibold text-xs h-9 px-5 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                <span>Saving...</span>
              </>
            ) : (
              <span>Save changes</span>
            )}
          </Button>
        </div>
      )}
    </form>
  );
}
