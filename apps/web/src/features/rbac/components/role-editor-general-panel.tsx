'use client';

import { Input, Textarea } from '@salon/ui';
import { Lock, Shield } from 'lucide-react';
import type { UseFormReturn } from 'react-hook-form';
import type { RoleFormValues } from '../schema';
import type { Role } from '../types';

interface RoleEditorGeneralPanelProps {
  form: UseFormReturn<RoleFormValues>;
  existingRole?: Role | null;
}

export function RoleEditorGeneralPanel({ form, existingRole }: RoleEditorGeneralPanelProps) {
  const {
    register,
    formState: { errors },
  } = form;

  const isSystemRole = Boolean(existingRole?.isSystem);
  const isOwner = Boolean(existingRole?.isSystem && existingRole?.name.toLowerCase() === 'owner');

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl">
      {/* Role Protection Banner */}
      {isOwner ? (
        <div className="rounded-card border border-primary/20 bg-surface-faded p-4 flex items-start gap-3 shadow-sm">
          <Lock className="h-5 w-5 text-primary shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-bold text-primary">Permanent Owner Superadmin</p>
            <p className="text-muted-foreground leading-relaxed">
              The Account Owner role automatically has full, permanent access to all salon areas,
              financials, and settings. It cannot be modified or deleted to ensure your business can
              always be managed.
            </p>
          </div>
        </div>
      ) : isSystemRole ? (
        <div className="rounded-card border border-border bg-surface-faded p-4 flex items-start gap-3 shadow-sm">
          <Lock className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-bold text-primary">System Default Role</p>
            <p className="text-muted-foreground leading-relaxed">
              System role names are fixed to standard salon conventions, but you can customize its
              permissions in the Permissions matrix tab.
            </p>
          </div>
        </div>
      ) : null}

      {/* Main Details Card */}
      <div className="p-5 rounded-card border border-border bg-surface space-y-4 shadow-sm">
        <div className="flex items-center gap-2 pb-2 border-b border-border">
          <Shield className="h-4 w-4 text-primary" />
          <h3 className="text-xs font-bold text-primary uppercase tracking-wider">
            General Information
          </h3>
        </div>

        <div className="space-y-4">
          {/* Role Name */}
          <div className="space-y-1.5">
            <label htmlFor="name" className="text-xs font-semibold text-primary">
              Role name <span className="text-danger">*</span>
            </label>
            <Input
              id="name"
              placeholder="e.g. Senior Colorist or Receptionist"
              disabled={isSystemRole}
              {...register('name')}
              aria-invalid={Boolean(errors.name)}
              className="text-xs h-10"
            />
            {errors.name && <p className="text-2xs text-danger">{errors.name.message}</p>}
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label htmlFor="description" className="text-xs font-semibold text-primary">
              Description / Notes
            </label>
            <Textarea
              id="description"
              placeholder="Explain the responsibilities and scope of access for team members assigned to this role…"
              rows={4}
              disabled={isSystemRole}
              {...register('description')}
              aria-invalid={Boolean(errors.description)}
              className="text-xs"
            />
            {errors.description && (
              <p className="text-2xs text-danger">{errors.description.message}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
