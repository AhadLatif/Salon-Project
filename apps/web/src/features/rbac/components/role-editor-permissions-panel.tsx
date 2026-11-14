'use client';

import { Badge, Button, Checkbox, Input } from '@salon/ui';
import { Search, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { groupPermissionsByModule, type RoleFormValues } from '../schema';
import type { Permission, Role } from '../types';

interface RoleEditorPermissionsPanelProps {
  form: UseFormReturn<RoleFormValues>;
  catalog: Permission[];
  existingRole?: Role | null;
}

export function RoleEditorPermissionsPanel({
  form,
  catalog,
  existingRole,
}: RoleEditorPermissionsPanelProps) {
  const { watch, setValue } = form;
  const [searchQuery, setSearchQuery] = useState('');

  const isOwner = Boolean(existingRole?.isSystem && existingRole?.name.toLowerCase() === 'owner');
  const selectedPermissions = watch('permissions') || [];
  const selectedSet = useMemo(() => new Set(selectedPermissions), [selectedPermissions]);

  // Filter catalog by search query
  const filteredCatalog = useMemo(() => {
    if (!searchQuery.trim()) return catalog;
    const q = searchQuery.toLowerCase();
    return catalog.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.module.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q),
    );
  }, [catalog, searchQuery]);

  const groupedModules = useMemo(
    () => groupPermissionsByModule(filteredCatalog),
    [filteredCatalog],
  );

  function togglePermission(code: string) {
    if (isOwner) return;
    if (selectedSet.has(code)) {
      setValue(
        'permissions',
        selectedPermissions.filter((c) => c !== code),
        { shouldDirty: true },
      );
    } else {
      setValue('permissions', [...selectedPermissions, code], { shouldDirty: true });
    }
  }

  function handleSelectAll() {
    if (isOwner) return;
    const allCodes = Array.from(new Set([...selectedPermissions, ...catalog.map((p) => p.code)]));
    setValue('permissions', allCodes, { shouldDirty: true });
  }

  function handleClearAll() {
    if (isOwner) return;
    setValue('permissions', [], { shouldDirty: true });
  }

  function toggleModule(modulePerms: Permission[]) {
    if (isOwner) return;
    const moduleCodes = modulePerms.map((p) => p.code);
    const allSelected = moduleCodes.every((c) => selectedSet.has(c));

    if (allSelected) {
      // Deselect all in this module
      setValue(
        'permissions',
        selectedPermissions.filter((c) => !moduleCodes.includes(c)),
        { shouldDirty: true },
      );
    } else {
      // Select all in this module
      const combined = Array.from(new Set([...selectedPermissions, ...moduleCodes]));
      setValue('permissions', combined, { shouldDirty: true });
    }
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl">
      {/* Superadmin Protection Notice */}
      {isOwner && (
        <div className="rounded-card border border-primary/20 bg-surface-faded p-4 flex items-start gap-3 shadow-sm">
          <ShieldCheck className="h-5 w-5 text-primary shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-bold text-primary">Permanent Owner Superadmin</p>
            <p className="text-muted-foreground leading-relaxed">
              The Account Owner has full access to all workspace areas and operations by default.
              Permissions cannot be revoked from the Account Owner.
            </p>
          </div>
        </div>
      )}

      {/* Top Toolbar: Search + Quick Select Actions */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between pb-2 border-b border-border">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search permissions by name, module, or code…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-xs rounded-input"
          />
        </div>

        {!isOwner && (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSelectAll}
              className="rounded-btn text-2xs font-semibold h-8 px-3 border-border hover:bg-surface-faded cursor-pointer"
            >
              Select all
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleClearAll}
              className="rounded-btn text-2xs font-semibold h-8 px-3 border-border hover:bg-surface-faded cursor-pointer"
            >
              Clear all
            </Button>
            <Badge variant="outline" className="text-2xs font-bold px-2 py-1 ml-1">
              {selectedPermissions.length} / {catalog.length} selected
            </Badge>
          </div>
        )}
      </div>

      {/* Permissions Module Cards */}
      {groupedModules.length === 0 ? (
        <div className="p-8 text-center text-xs text-muted-foreground rounded-card border border-dashed border-border bg-surface">
          No permissions match &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <div className="space-y-6">
          {groupedModules.map(({ module, permissions }) => {
            const selectedInModule = permissions.filter((p) => selectedSet.has(p.code)).length;
            const allSelectedInModule =
              permissions.length > 0 && selectedInModule === permissions.length;

            return (
              <div
                key={module}
                className="rounded-card border border-border bg-surface overflow-hidden shadow-sm"
              >
                {/* Module Header Bar */}
                <div className="px-4 py-3 bg-surface-faded/60 border-b border-border flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    <h4 className="text-xs font-bold text-primary">{module}</h4>
                    <span className="text-2xs text-muted-foreground font-medium">
                      ({selectedInModule} of {permissions.length})
                    </span>
                  </div>

                  {!isOwner && (
                    <button
                      type="button"
                      onClick={() => toggleModule(permissions)}
                      className="text-2xs font-semibold text-primary hover:underline cursor-pointer"
                    >
                      {allSelectedInModule ? 'Deselect module' : 'Select all in module'}
                    </button>
                  )}
                </div>

                {/* Permissions Grid */}
                <div className="p-3 grid grid-cols-1 gap-2">
                  {permissions.map((perm) => {
                    const isChecked = selectedSet.has(perm.code);

                    return (
                      <label
                        key={perm.code}
                        htmlFor={`perm-${perm.code}`}
                        className={`p-3 rounded-card border transition-colors flex items-start gap-3 select-none ${
                          isOwner ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'
                        } ${
                          isChecked
                            ? 'border-primary/40 bg-surface-faded/40'
                            : 'border-border bg-surface hover:bg-surface-faded/20'
                        }`}
                      >
                        <div className="pt-0.5">
                          <Checkbox
                            id={`perm-${perm.code}`}
                            checked={isChecked}
                            disabled={isOwner}
                            onCheckedChange={() => togglePermission(perm.code)}
                            aria-label={`Permission ${perm.name}`}
                          />
                        </div>

                        <div className="space-y-0.5 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-primary">{perm.name}</span>
                            <span className="font-mono text-3xs text-muted-foreground bg-surface-faded px-1.5 py-0.5 rounded border border-border">
                              {perm.code}
                            </span>
                          </div>
                          {perm.description && (
                            <p className="text-2xs text-muted-foreground leading-relaxed">
                              {perm.description}
                            </p>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
