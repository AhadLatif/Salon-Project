'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  Checkbox,
  DatePicker,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@salon/ui';
import { AlertCircle, Loader2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { useCapability } from '@/features/rbac';
import { customerAccess } from '../access';
import { CustomerApiError } from '../api';
import { useCreateCustomer } from '../hooks';
import type { CreateCustomerInput } from '../types';

const formSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(200),
  lastName: z.string().trim().max(200).optional(),
  phoneNumber: z
    .string()
    .trim()
    .regex(
      /^[+]?[(]?[0-9]{1,4}[)]?[-\s./0-9]*$/,
      'Phone number must be a valid format (e.g. +1234567890)',
    )
    .or(z.literal(''))
    .optional(),
  email: z.string().trim().email('Invalid email address').max(255).or(z.literal('')).optional(),
  gender: z.enum(['male', 'female', 'other', 'prefer_not_to_say']),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be YYYY-MM-DD')
    .or(z.literal(''))
    .optional(),
  marketingOptIn: z.boolean(),
});

type FormValues = z.infer<typeof formSchema>;

interface AddCustomerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddCustomerModal({ open, onOpenChange }: AddCustomerModalProps) {
  const { allowed: canCreate } = useCapability(customerAccess.create);
  const [formError, setFormError] = useState<string | null>(null);
  const createMutation = useCreateCustomer();

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      phoneNumber: '',
      email: '',
      gender: 'prefer_not_to_say',
      dateOfBirth: '',
      marketingOptIn: false,
    },
  });

  if (!canCreate) return null;

  async function onSubmit(values: FormValues) {
    setFormError(null);
    try {
      const sanitizedPhone = values.phoneNumber?.replace(/[\s\-().]/g, '') || null;
      const payload: CreateCustomerInput = {
        firstName: values.firstName,
        lastName: values.lastName || null,
        phoneNumber: sanitizedPhone,
        email: values.email || null,
        gender: values.gender,
        dateOfBirth: values.dateOfBirth || null,
        marketingOptIn: values.marketingOptIn,
      };

      await createMutation.mutateAsync(payload);
      toast.success('Client profile created successfully');
      reset();
      onOpenChange(false);
    } catch (err) {
      if (err instanceof CustomerApiError) {
        setFormError(err.message);
      } else if (err instanceof Error) {
        setFormError(err.message);
      } else {
        setFormError('Failed to create customer. Please check the details and try again.');
      }
    }
  }

  function handleClose(isOpen: boolean) {
    if (!isOpen) {
      reset();
      setFormError(null);
    }
    onOpenChange(isOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-card bg-surface-faded text-primary shadow-sm">
              <UserPlus className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle>Add new client</DialogTitle>
              <DialogDescription>
                Create a client record to manage appointments, contact details, and history.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-input border border-danger/40 bg-danger-subtle p-3 text-xs font-medium text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-1" noValidate>
          {/* Names Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="firstName" className="text-xs font-medium text-gray-700">
                First name <span className="text-danger">*</span>
              </label>
              <Input
                id="firstName"
                placeholder="Sarah"
                aria-invalid={errors.firstName ? 'true' : undefined}
                {...register('firstName')}
              />
              {errors.firstName && (
                <p role="alert" className="text-xs font-medium text-danger">
                  {errors.firstName.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="lastName" className="text-xs font-medium text-gray-700">
                Last name
              </label>
              <Input
                id="lastName"
                placeholder="Jenkins"
                aria-invalid={errors.lastName ? 'true' : undefined}
                {...register('lastName')}
              />
              {errors.lastName && (
                <p role="alert" className="text-xs font-medium text-danger">
                  {errors.lastName.message}
                </p>
              )}
            </div>
          </div>

          {/* Contact Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-xs font-medium text-gray-700">
                Email address
              </label>
              <Input
                id="email"
                type="email"
                placeholder="sarah@example.com"
                aria-invalid={errors.email ? 'true' : undefined}
                {...register('email')}
              />
              {errors.email && (
                <p role="alert" className="text-xs font-medium text-danger">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="phoneNumber" className="text-xs font-medium text-gray-700">
                Mobile number
              </label>
              <Input
                id="phoneNumber"
                type="tel"
                placeholder="+1 555 234 5678"
                aria-invalid={errors.phoneNumber ? 'true' : undefined}
                {...register('phoneNumber')}
              />
              {errors.phoneNumber && (
                <p role="alert" className="text-xs font-medium text-danger">
                  {errors.phoneNumber.message}
                </p>
              )}
            </div>
          </div>

          {/* Gender & DOB */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="gender" className="text-xs font-medium text-gray-700">
                Gender
              </label>
              <Controller
                control={control}
                name="gender"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="gender">
                      <SelectValue placeholder="Select gender" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="prefer_not_to_say">Prefer not to say</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="dateOfBirth" className="text-xs font-medium text-gray-700">
                Date of birth
              </label>
              <Controller
                control={control}
                name="dateOfBirth"
                render={({ field }) => (
                  <DatePicker
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="Select date of birth..."
                    className="h-10 text-xs"
                    ariaLabel="Choose date of birth"
                  />
                )}
              />
              {errors.dateOfBirth && (
                <p role="alert" className="text-xs font-medium text-danger">
                  {errors.dateOfBirth.message}
                </p>
              )}
            </div>
          </div>

          {/* Marketing Opt-in */}
          <div className="pt-1">
            <label
              htmlFor="customer-marketing-opt-in"
              className="flex items-center gap-2.5 cursor-pointer select-none text-xs text-gray-700"
            >
              <Checkbox
                id="customer-marketing-opt-in"
                {...register('marketingOptIn')}
                aria-label="Client marketing consent"
              />
              <span>Client consented to receive marketing updates & reminders via SMS/Email</span>
            </label>
          </div>

          <DialogFooter className="pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleClose(false)}
              disabled={isSubmitting}
              className="rounded-btn"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} className="rounded-btn gap-2">
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-surface" />
                  <span>Saving client…</span>
                </>
              ) : (
                'Save client'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
