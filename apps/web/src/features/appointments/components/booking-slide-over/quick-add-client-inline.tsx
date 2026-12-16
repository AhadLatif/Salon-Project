'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Input } from '@salon/ui';
import { ArrowLeft, Loader2, UserPlus } from 'lucide-react';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { CustomerApiError } from '@/features/customers/api';
import { useCreateCustomer } from '@/features/customers/hooks';
import { clientCustomerSchema } from '@/features/customers/schema';
import type { Customer } from '@/features/customers/types';

const fields = [
  { name: 'firstName', label: 'First name *', placeholder: 'e.g. Jane', type: 'text' },
  { name: 'lastName', label: 'Last name', placeholder: 'e.g. Doe', type: 'text' },
  { name: 'phoneNumber', label: 'Mobile number', placeholder: '+1 212 555 0192', type: 'tel' },
  { name: 'email', label: 'Email address', placeholder: 'jane@example.com', type: 'email' },
] as const;

const schema = clientCustomerSchema.pick({ firstName: true, lastName: true, email: true }).extend({
  phoneNumber: z
    .string()
    .trim()
    .refine(
      (value) => !value || /^\+?[1-9]\d{1,14}$/.test(value.replace(/[\s().-]/g, '')),
      'Enter a phone number including its country code.',
    ),
});

type QuickClientValues = z.infer<typeof schema>;

interface QuickAddClientInlineProps {
  onClientCreated: (client: Customer) => void;
  onCancel: () => void;
}

export function QuickAddClientInline({ onClientCreated, onCancel }: QuickAddClientInlineProps) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const createCustomerMutation = useCreateCustomer();
  const {
    register,
    handleSubmit,
    setError: setFieldError,
    formState: { errors },
  } = useForm<QuickClientValues>({
    resolver: zodResolver(schema),
    mode: 'onBlur',
    defaultValues: { firstName: '', lastName: '', phoneNumber: '', email: '' },
  });

  async function submit(values: QuickClientValues) {
    setError(null);
    const phone = values.phoneNumber.replace(/[\s().-]/g, '');
    try {
      const created = await createCustomerMutation.mutateAsync({
        firstName: values.firstName,
        lastName: values.lastName || undefined,
        phoneNumber: phone ? `+${phone.replace(/^\+/, '')}` : undefined,
        email: values.email || undefined,
        gender: 'prefer_not_to_say',
      });
      onClientCreated(created);
    } catch (err) {
      const details = err instanceof CustomerApiError ? err.details : undefined;
      const invalidFields = fields.filter(({ name }) => Boolean(details?.[name]));
      for (const [index, { name }] of invalidFields.entries()) {
        setFieldError(
          name,
          { type: 'server', message: details?.[name] },
          { shouldFocus: index === 0 },
        );
      }
      if (invalidFields.length === 0) {
        setError(err instanceof Error ? err.message : 'Failed to create client profile.');
      }
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="p-4 space-y-4 animate-step-enter">
      <div className="flex items-center gap-2 pb-2 border-b border-border">
        <button
          type="button"
          onClick={onCancel}
          className="p-1 -ml-1 rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer"
          aria-label="Back to client list"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h4 className="text-sm font-bold text-primary">New Client Details</h4>
      </div>

      {error && (
        <div
          role="alert"
          className="p-2.5 rounded-card border border-danger/20 bg-danger-subtle text-xs text-danger"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        {fields.map(({ name, label, placeholder, type }) => {
          const inputId = `${id}-${name}`;
          const fieldError = errors[name]?.message;
          return (
            <div key={name} className={type === 'text' ? 'space-y-1' : 'col-span-2 space-y-1'}>
              <label htmlFor={inputId} className="text-2xs font-semibold text-muted-foreground">
                {label}
              </label>
              <Input
                {...register(name)}
                id={inputId}
                type={type}
                placeholder={placeholder}
                required={name === 'firstName'}
                autoFocus={name === 'firstName'}
                aria-invalid={Boolean(fieldError)}
                aria-describedby={fieldError ? `${inputId}-error` : undefined}
                className="h-9 text-xs rounded-input bg-surface border-border"
              />
              {fieldError && (
                <p id={`${inputId}-error`} role="alert" className="text-xs text-danger">
                  {fieldError}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onCancel}
          className="flex-1 rounded-btn text-xs font-semibold h-9 border-border"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={createCustomerMutation.isPending}
          className="flex-1 rounded-btn text-xs font-semibold h-9 bg-primary text-primary-foreground hover:bg-gray-800"
        >
          {createCustomerMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <span className="flex items-center gap-1.5">
              <UserPlus className="h-3.5 w-3.5" />
              <span>Add Client</span>
            </span>
          )}
        </Button>
      </div>
    </form>
  );
}
