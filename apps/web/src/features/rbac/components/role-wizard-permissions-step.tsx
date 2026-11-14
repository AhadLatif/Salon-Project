'use client';

import { Checkbox } from '@salon/ui';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { FRESHA_AREAS, getAreaForPermission } from '../fresha-permissions';
import type { Permission } from '../types';

interface RoleWizardPermissionsStepProps {
  catalog: Permission[];
  selectedCodes: string[];
  onToggleCode: (code: string) => void;
  onToggleArea: (areaId: string, enableAll: boolean) => void;
}

export function RoleWizardPermissionsStep({
  catalog,
  selectedCodes,
  onToggleCode,
  onToggleArea,
}: RoleWizardPermissionsStepProps) {
  const [expandedAreaId, setExpandedAreaId] = useState<string | null>(null);

  const selectedSet = useMemo(() => new Set(selectedCodes), [selectedCodes]);

  // Group permissions into areas
  const permissionsByArea = useMemo(() => {
    const map = new Map<string, Permission[]>();
    for (const p of catalog) {
      const areaId = getAreaForPermission(p.code);
      const list = map.get(areaId) ?? [];
      list.push(p);
      map.set(areaId, list);
    }
    return map;
  }, [catalog]);

  return (
    <div className="max-w-3xl mx-auto py-8 sm:py-12 space-y-8 animate-fade-in">
      {/* Step Header */}
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-primary">
          Choose permissions
        </h1>
        <p className="text-sm text-muted-foreground">
          Choose what areas are accessible to each permission role
        </p>
      </div>

      {/* Areas List */}
      <div className="space-y-3">
        {FRESHA_AREAS.map((area) => {
          const perms = permissionsByArea.get(area.id) ?? [];
          const grantedCount = perms.filter((p) => selectedSet.has(p.code)).length;
          const isFull = perms.length > 0 && grantedCount === perms.length;
          const isPartial = grantedCount > 0 && grantedCount < perms.length;
          const isExpanded = expandedAreaId === area.id;

          return (
            <div
              key={area.id}
              className="rounded-card border border-border bg-surface overflow-hidden shadow-sm transition-colors"
            >
              {/* Area Summary Row */}
              <div className="p-4 sm:p-5 flex items-center justify-between gap-4 transition-colors select-none">
                <button
                  type="button"
                  onClick={() => setExpandedAreaId(isExpanded ? null : area.id)}
                  className="flex items-center gap-3 min-w-0 text-left cursor-pointer hover:opacity-80 transition-opacity"
                >
                  {/* Status Dot */}
                  <span
                    className={`h-2.5 w-2.5 rounded-full shrink-0 transition-colors ${
                      isFull
                        ? 'bg-success ring-2 ring-success/20'
                        : isPartial
                          ? 'bg-primary ring-2 ring-primary/20'
                          : 'bg-border'
                    }`}
                    title={isFull ? 'Full access' : isPartial ? 'Partial access' : 'No access'}
                  />

                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-primary truncate">{area.name}</h3>
                    <p className="text-xs text-muted-foreground line-clamp-1">{area.description}</p>
                  </div>
                </button>

                <div className="flex items-center gap-3 shrink-0">
                  {/* Master Toggle Checkbox */}
                  <label
                    htmlFor={`area-master-${area.id}`}
                    className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-primary"
                  >
                    <Checkbox
                      id={`area-master-${area.id}`}
                      checked={isFull}
                      onCheckedChange={(checked) => onToggleArea(area.id, checked)}
                      aria-label={`Toggle all ${area.name} permissions`}
                    />
                    <span className="hidden sm:inline">
                      {isFull ? 'Full access' : isPartial ? 'Partial access' : 'No access'}
                    </span>
                  </label>

                  <button
                    type="button"
                    onClick={() => setExpandedAreaId(isExpanded ? null : area.id)}
                    className="p-1 rounded-full text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                    aria-label={isExpanded ? 'Collapse permissions' : 'Expand permissions'}
                  >
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Granular Permissions Dropdown */}
              {isExpanded && perms.length > 0 && (
                <div className="px-5 pb-5 pt-2 border-t border-border bg-surface-faded/20 space-y-3">
                  <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Granular permissions for {area.name} ({grantedCount}/{perms.length})
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {perms.map((p) => {
                      const isChecked = selectedSet.has(p.code);
                      return (
                        <label
                          key={p.code}
                          htmlFor={`perm-wiz-${p.code}`}
                          className="flex items-start gap-2.5 p-2.5 rounded-input border border-border/60 bg-surface hover:bg-surface-faded/50 transition-colors cursor-pointer select-none"
                        >
                          <Checkbox
                            id={`perm-wiz-${p.code}`}
                            checked={isChecked}
                            onCheckedChange={() => onToggleCode(p.code)}
                            aria-label={`Toggle permission ${p.name}`}
                            className="mt-0.5"
                          />
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-primary block truncate">
                              {p.name}
                            </span>
                            {p.description && (
                              <span className="text-2xs text-muted-foreground block line-clamp-1">
                                {p.description}
                              </span>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
