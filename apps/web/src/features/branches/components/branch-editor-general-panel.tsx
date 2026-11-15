'use client';

import { Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@salon/ui';
import { Store } from 'lucide-react';
import type { Control, FieldErrors, UseFormRegister } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import type { BranchFormValues } from './branch-editor-schema';

interface BranchEditorGeneralPanelProps {
  register: UseFormRegister<BranchFormValues>;
  control: Control<BranchFormValues>;
  errors: FieldErrors<BranchFormValues>;
  watchedName?: string;
}

export function BranchEditorGeneralPanel({
  register,
  control,
  errors,
  watchedName = '',
}: BranchEditorGeneralPanelProps) {
  const initials =
    watchedName
      ?.trim()
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'BR';

  return (
    <div className="space-y-8 animate-step-enter">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-primary">
          Location Profile
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
          Manage your salon branch's primary identity, contact details, and operating status.
        </p>
      </div>

      {/* Large Circular Avatar Badge */}
      <div className="relative inline-block">
        <div className="flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-full bg-surface-faded border-2 border-primary/50 text-primary font-bold text-xl sm:text-2xl select-none shadow-sm">
          {watchedName ? initials : <Store className="h-8 w-8 sm:h-10 sm:w-10 text-primary" />}
        </div>
      </div>

      {/* Form Fields */}
      <div className="space-y-6 max-w-2xl">
        <div className="space-y-2">
          <label htmlFor="branch-name" className="text-sm font-semibold text-primary">
            Location Name <span className="text-danger">*</span>
          </label>
          <Input
            id="branch-name"
            {...register('name')}
            placeholder="e.g. Downtown Flagship Salon"
            aria-invalid={Boolean(errors.name)}
            className="h-10 text-sm rounded-input bg-surface border-border"
          />
          {errors.name && <p className="text-xs text-danger">{errors.name.message}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label htmlFor="branch-phone" className="text-sm font-semibold text-primary">
              Contact Phone
            </label>
            <Input
              id="branch-phone"
              {...register('phoneNumber')}
              placeholder="+1234567890"
              aria-invalid={Boolean(errors.phoneNumber)}
              className="h-10 text-sm rounded-input bg-surface border-border"
            />
            {errors.phoneNumber && (
              <p className="text-xs text-danger">{errors.phoneNumber.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="branch-email" className="text-sm font-semibold text-primary">
              Email Address
            </label>
            <Input
              id="branch-email"
              type="email"
              {...register('email')}
              placeholder="location@salon.com"
              aria-invalid={Boolean(errors.email)}
              className="h-10 text-sm rounded-input bg-surface border-border"
            />
            {errors.email && <p className="text-xs text-danger">{errors.email.message}</p>}
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="branch-status" className="text-sm font-semibold text-primary">
            Operating Status
          </label>
          <Controller
            name="status"
            control={control}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  id="branch-status"
                  className="h-10 text-sm rounded-input bg-surface border-border"
                >
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active (Accepting appointments)</SelectItem>
                  <SelectItem value="inactive">Inactive (Temporarily closed)</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
          {errors.status && <p className="text-xs text-danger">{errors.status.message}</p>}
        </div>
      </div>
    </div>
  );
}
