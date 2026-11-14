'use client';

import { Input, Textarea } from '@salon/ui';

interface RoleWizardNameStepProps {
  name: string;
  description: string;
  onNameChange: (val: string) => void;
  onDescriptionChange: (val: string) => void;
  error?: string | null;
}

export function RoleWizardNameStep({
  name,
  description,
  onNameChange,
  onDescriptionChange,
  error,
}: RoleWizardNameStepProps) {
  return (
    <div className="max-w-xl mx-auto py-8 sm:py-12 space-y-8 animate-fade-in">
      {/* Step Header */}
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-primary">
          Add permission role
        </h1>
        <p className="text-sm text-muted-foreground">
          Enter a name for the permission role you're creating
        </p>
      </div>

      {/* Inputs Form */}
      <div className="space-y-6">
        {/* Role Name */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="role-wizard-name" className="text-xs font-semibold text-primary">
              Name <span className="text-danger">*</span>
            </label>
            <span className="text-2xs font-medium text-muted-foreground tabular-nums">
              {name.length}/50
            </span>
          </div>

          <Input
            id="role-wizard-name"
            value={name}
            onChange={(e) => onNameChange(e.target.value.slice(0, 50))}
            placeholder="e.g. Manager, Senior Stylist"
            autoFocus
            className="h-11 text-sm rounded-input"
            aria-invalid={Boolean(error)}
          />

          {error && <p className="text-2xs text-danger font-medium">{error}</p>}
        </div>

        {/* Role Description */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="role-wizard-desc" className="text-xs font-semibold text-primary">
              Description <span className="text-muted-foreground font-normal">(optional)</span>
            </label>
            <span className="text-2xs font-medium text-muted-foreground tabular-nums">
              {description.length}/255
            </span>
          </div>

          <Textarea
            id="role-wizard-desc"
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value.slice(0, 255))}
            placeholder="Briefly describe what responsibilities and access this role grants…"
            rows={3}
            className="text-xs rounded-input resize-none"
          />
        </div>
      </div>
    </div>
  );
}
