'use client';

import {
  DatePicker,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@salon/ui';
import type { Control, FieldErrors, UseFormRegister } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import { type ClientFormValues, COUNTRY_CODES } from '../../schema';

interface CustomerProfileTabProps {
  register: UseFormRegister<ClientFormValues>;
  control: Control<ClientFormValues>;
  errors: FieldErrors<ClientFormValues>;
  watchedFirstName?: string;
  watchedLastName?: string;
}

export function CustomerProfileTab({
  register,
  control,
  errors,
  watchedFirstName = '',
  watchedLastName = '',
}: CustomerProfileTabProps) {
  const initials = `${watchedFirstName?.[0] || 'C'}${
    watchedLastName?.[0] || (watchedFirstName ? '' : 'S')
  }`.toUpperCase();

  return (
    <div className="space-y-8 animate-step-enter">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-primary">Profile</h2>
        <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
          Manage your client&apos;s personal details and primary contact information.
        </p>
      </div>

      {/* Large Circular Avatar with Pencil Edit Badge */}
      <div className="relative inline-block">
        <div className="flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-full bg-surface-faded border border-border text-primary font-bold text-xl sm:text-2xl select-none shadow-sm">
          {initials}
        </div>
      </div>

      {/* Form Fields Grid */}
      <div className="space-y-6">
        {/* Row 1: First name | Last name */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label htmlFor="client-first-name" className="text-sm font-semibold text-primary">
              First name <span className="text-danger">*</span>
            </label>
            <Input
              id="client-first-name"
              placeholder="e.g. Christine"
              className="h-11 sm:h-12 rounded-input text-sm px-4"
              aria-invalid={Boolean(errors.firstName)}
              aria-describedby={errors.firstName ? 'client-first-name-error' : undefined}
              {...register('firstName')}
            />
            {errors.firstName && (
              <p id="client-first-name-error" role="alert" className="text-xs text-danger">
                {errors.firstName.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="client-last-name" className="text-sm font-semibold text-primary">
              Last name
            </label>
            <Input
              id="client-last-name"
              placeholder="e.g. Stevens"
              className="h-11 sm:h-12 rounded-input text-sm px-4"
              aria-invalid={Boolean(errors.lastName)}
              aria-describedby={errors.lastName ? 'client-last-name-error' : undefined}
              {...register('lastName')}
            />
            {errors.lastName && (
              <p id="client-last-name-error" role="alert" className="text-xs text-danger">
                {errors.lastName.message}
              </p>
            )}
          </div>
        </div>

        {/* Row 2: Email | Phone */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label htmlFor="client-email" className="text-sm font-semibold text-primary">
              Email
            </label>
            <Input
              id="client-email"
              type="email"
              placeholder="christine.stevens@example.com"
              className="h-11 sm:h-12 rounded-input text-sm px-4"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'client-email-error' : undefined}
              {...register('email')}
            />
            {errors.email && (
              <p id="client-email-error" role="alert" className="text-xs text-danger">
                {errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="client-phone" className="text-sm font-semibold text-primary">
              Phone
            </label>
            <div className="flex gap-2">
              <div className="shrink-0 w-32 sm:w-36">
                <Controller
                  control={control}
                  name="countryCode"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger
                        aria-label="Country code"
                        className="h-11 sm:h-12 text-sm font-semibold"
                      >
                        <SelectValue placeholder="+1" />
                      </SelectTrigger>
                      <SelectContent>
                        {COUNTRY_CODES.map((c) => (
                          <SelectItem key={c.code} value={c.code}>
                            {c.code} ({c.country})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <Input
                id="client-phone"
                type="tel"
                placeholder="212 555 0147"
                className="h-11 sm:h-12 rounded-input text-sm px-4 flex-1"
                aria-invalid={Boolean(errors.phoneNumber)}
                aria-describedby={errors.phoneNumber ? 'client-phone-error' : undefined}
                {...register('phoneNumber')}
              />
            </div>
            {errors.phoneNumber && (
              <p id="client-phone-error" role="alert" className="text-xs text-danger">
                {errors.phoneNumber.message}
              </p>
            )}
          </div>
        </div>

        {/* Row 3: Date of birth */}
        <div className="space-y-2">
          <label htmlFor="client-dob" className="text-sm font-semibold text-primary">
            Date of birth
          </label>
          <Controller
            name="dateOfBirth"
            control={control}
            render={({ field }) => (
              <DatePicker
                id="client-dob"
                value={field.value}
                onChange={field.onChange}
                placeholder="Select date of birth..."
                ariaLabel="Date of birth"
                className="max-w-sm"
              />
            )}
          />
          {errors.dateOfBirth && (
            <p id="client-dob-error" role="alert" className="text-xs text-danger">
              {errors.dateOfBirth.message}
            </p>
          )}
        </div>

        {/* Row 4: Gender | Pronouns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label htmlFor="client-gender" className="text-sm font-semibold text-primary">
              Gender
            </label>
            <Controller
              control={control}
              name="gender"
              render={({ field }) => (
                <Select
                  value={field.value || 'none'}
                  onValueChange={(val) => field.onChange(val === 'none' ? '' : val)}
                >
                  <SelectTrigger id="client-gender" className="h-11 sm:h-12 text-sm px-4">
                    <SelectValue placeholder="Select an option" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Select an option</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                    <SelectItem value="prefer_not_to_say">Prefer not to say</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
