'use client';

import { Button, Input } from '@salon/ui';
import { ArrowLeft, Loader2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useCreateCustomer } from '@/features/customers/hooks';
import type { Customer } from '@/features/customers/types';

interface QuickAddClientInlineProps {
  onClientCreated: (client: Customer) => void;
  onCancel: () => void;
}

export function QuickAddClientInline({ onClientCreated, onCancel }: QuickAddClientInlineProps) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  const createCustomerMutation = useCreateCustomer();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!firstName.trim()) {
      setError('First name is required.');
      return;
    }

    try {
      const created = await createCustomerMutation.mutateAsync({
        firstName: firstName.trim(),
        lastName: lastName.trim() || undefined,
        phoneNumber: phone.trim() || undefined,
        email: email.trim() || undefined,
        gender: 'prefer_not_to_say',
      });
      onClientCreated(created);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to create client profile.');
    }
  }

  return (
    <form onSubmit={handleSubmit} className="p-4 space-y-4 animate-step-enter">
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
        <div className="p-2.5 rounded-card border border-danger/20 bg-danger-subtle text-xs text-danger">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <label
            htmlFor="quick-first-name"
            className="text-2xs font-semibold text-muted-foreground"
          >
            First name *
          </label>
          <Input
            id="quick-first-name"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="e.g. Jane"
            className="h-9 text-xs rounded-input bg-surface border-border"
            autoFocus
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="quick-last-name" className="text-2xs font-semibold text-muted-foreground">
            Last name
          </label>
          <Input
            id="quick-last-name"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="e.g. Doe"
            className="h-9 text-xs rounded-input bg-surface border-border"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="quick-phone" className="text-2xs font-semibold text-muted-foreground">
          Mobile number
        </label>
        <Input
          id="quick-phone"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+1 555 0192"
          className="h-9 text-xs rounded-input bg-surface border-border"
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="quick-email" className="text-2xs font-semibold text-muted-foreground">
          Email address
        </label>
        <Input
          id="quick-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="jane@example.com"
          className="h-9 text-xs rounded-input bg-surface border-border"
        />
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
