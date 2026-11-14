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
} from '@salon/ui';
import { Loader2, Lock, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { type FieldPath, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { AuthApiError, updateProfileRequest } from '@/features/auth/api';
import { useSession } from '@/features/auth/session';
import {
  COUNTRY_CODES,
  normalizePhoneNumber,
  type PersonalDetailsFormValues,
  personalDetailsSchema,
} from '../schema';

// Parse phone number into country code + subscriber digits
function parsePhone(rawPhone?: string | null) {
  if (!rawPhone) return { countryCode: '+1', phoneNumber: '' };
  const matched = COUNTRY_CODES.find((c) => rawPhone.startsWith(c.code));
  if (matched) {
    return {
      countryCode: matched.code,
      phoneNumber: rawPhone.slice(matched.code.length),
    };
  }
  return { countryCode: '+1', phoneNumber: rawPhone };
}

export function PersonalDetailsCard() {
  const { user, portal, updateUser } = useSession();
  const [serverError, setServerError] = useState<string | null>(null);

  const initialPhone = parsePhone(user?.phone);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<PersonalDetailsFormValues>({
    resolver: zodResolver(personalDetailsSchema),
    mode: 'onBlur',
    defaultValues: {
      firstName: user?.firstName || user?.fullName?.split(' ')[0] || '',
      lastName: user?.lastName || user?.fullName?.split(' ').slice(1).join(' ') || '',
      countryCode: initialPhone.countryCode,
      phoneNumber: initialPhone.phoneNumber,
    },
  });

  // Re-sync default values if user object updates
  useEffect(() => {
    if (user) {
      const parsed = parsePhone(user.phone);
      reset({
        firstName: user.firstName || user.fullName?.split(' ')[0] || '',
        lastName: user.lastName || user.fullName?.split(' ').slice(1).join(' ') || '',
        countryCode: parsed.countryCode,
        phoneNumber: parsed.phoneNumber,
      });
    }
  }, [user, reset]);

  const selectedCountryCode = watch('countryCode');

  const serverToForm: ReadonlyMap<string, FieldPath<PersonalDetailsFormValues>> = new Map([
    ['firstName', 'firstName'],
    ['lastName', 'lastName'],
    ['phone', 'phoneNumber'],
  ]);

  const onSubmit = async (values: PersonalDetailsFormValues) => {
    setServerError(null);
    try {
      const normalizedPhone = normalizePhoneNumber(values.countryCode, values.phoneNumber);

      const res = await updateProfileRequest(
        {
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          phone: normalizedPhone ?? null,
        },
        portal,
      );

      // Update in-memory session and localStorage
      updateUser(res.user);

      toast.success('Personal profile updated', {
        description: 'Your account details have been saved successfully.',
      });
    } catch (err) {
      if (err instanceof AuthApiError) {
        if (err.details && Object.keys(err.details).length > 0) {
          for (const [backendField, message] of Object.entries(err.details)) {
            const formField = serverToForm.get(backendField);
            if (formField) {
              setError(formField, { type: 'server', message });
            } else {
              setServerError(message);
            }
          }
        } else {
          setServerError(err.message);
        }
      } else {
        setServerError('Failed to update profile. Please try again.');
      }
    }
  };

  const userInitials =
    user?.fullName
      ?.trim()
      .split(' ')
      .map((w) => w.charAt(0))
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'U';

  return (
    <div className="rounded-card border border-border bg-surface p-6 sm:p-8 shadow-sm space-y-8">
      {/* Header Profile Identity Tile */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pb-6 border-b border-border">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-surface-faded border border-border text-xl font-bold text-primary shadow-sm">
          {userInitials}
        </div>
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-bold text-primary truncate">
              {user?.fullName || 'Account User'}
            </h2>
            <span className="inline-flex items-center gap-1 rounded-pill bg-surface-faded px-2.5 py-0.5 text-2xs font-semibold text-muted-foreground border border-border">
              <ShieldCheck className="h-3 w-3 text-primary" />
              Verified Account
            </span>
          </div>
          <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
        </div>
      </div>

      {serverError && (
        <div
          role="alert"
          className="rounded-input border border-danger/30 bg-danger-subtle p-3.5 text-xs text-danger font-medium"
        >
          {serverError}
        </div>
      )}

      {/* Profile Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* First Name */}
          <div className="space-y-1.5">
            <label htmlFor="profile-first-name" className="text-xs font-semibold text-primary">
              First name <span className="text-danger">*</span>
            </label>
            <Input
              id="profile-first-name"
              type="text"
              placeholder="e.g. Sarah"
              className="rounded-input text-xs"
              aria-invalid={Boolean(errors.firstName)}
              {...register('firstName')}
            />
            {errors.firstName && (
              <p role="alert" className="text-xs text-danger">
                {errors.firstName.message}
              </p>
            )}
          </div>

          {/* Last Name */}
          <div className="space-y-1.5">
            <label htmlFor="profile-last-name" className="text-xs font-semibold text-primary">
              Last name <span className="text-danger">*</span>
            </label>
            <Input
              id="profile-last-name"
              type="text"
              placeholder="e.g. Jenkins"
              className="rounded-input text-xs"
              aria-invalid={Boolean(errors.lastName)}
              {...register('lastName')}
            />
            {errors.lastName && (
              <p role="alert" className="text-xs text-danger">
                {errors.lastName.message}
              </p>
            )}
          </div>
        </div>

        {/* Login Email (Protected / Read-Only per Fresha Standard) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="profile-login-email" className="text-xs font-semibold text-primary">
              Login email
            </label>
            <div className="flex items-center gap-1.5">
              <span className="flex items-center gap-1 text-2xs text-muted-foreground">
                <Lock className="h-3 w-3 text-muted-foreground" />
                Primary credential
              </span>
            </div>
          </div>
          <Input
            id="profile-login-email"
            type="email"
            value={user?.email || ''}
            readOnly
            disabled
            className="rounded-input text-xs bg-surface-faded border-border text-muted-foreground cursor-not-allowed"
          />
          <p className="text-2xs text-muted-foreground leading-relaxed">
            Your login email is verified at registration and used to authenticate across your
            devices and workspace roles.
          </p>
        </div>

        {/* Mobile Phone Number */}
        <div className="space-y-1.5">
          <label htmlFor="profile-phone-number" className="text-xs font-semibold text-primary">
            Phone number
          </label>
          <div className="flex gap-2">
            <div className="w-28 shrink-0">
              <Select
                value={selectedCountryCode}
                onValueChange={(val) => setValue('countryCode', val, { shouldDirty: true })}
              >
                <SelectTrigger className="rounded-input text-xs h-9">
                  <SelectValue placeholder="Code" />
                </SelectTrigger>
                <SelectContent className="max-h-56">
                  {COUNTRY_CODES.map((item) => (
                    <SelectItem
                      key={item.code}
                      value={item.code}
                      className="text-xs cursor-pointer"
                    >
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
                id="profile-phone-number"
                type="tel"
                placeholder="e.g. 7123 456789"
                className="rounded-input text-xs h-9"
                aria-invalid={Boolean(errors.phoneNumber)}
                {...register('phoneNumber')}
              />
            </div>
          </div>
          {errors.phoneNumber && (
            <p role="alert" className="text-xs text-danger">
              {errors.phoneNumber.message}
            </p>
          )}
          <p className="text-2xs text-muted-foreground">
            Used for notifications, account security alerts, and salon bookings.
          </p>
        </div>

        {/* Submit Actions */}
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
      </form>
    </div>
  );
}
