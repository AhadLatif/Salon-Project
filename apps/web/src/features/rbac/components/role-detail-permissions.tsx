'use client';

import { Badge, Input } from '@salon/ui';
import { Check, Search, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { groupPermissionsByModule } from '../schema';
import type { Permission, Role } from '../types';

interface RoleDetailPermissionsProps {
  role: Role;
  catalog: Permission[];
}

export function RoleDetailPermissions({ role, catalog }: RoleDetailPermissionsProps) {
  const [filterQuery, setFilterQuery] = useState('');

  const isOwner = role.isSystem && role.name.toLowerCase() === 'owner';
  const assignedSet = useMemo(() => {
    if (isOwner) {
      return new Set(catalog.map((p) => p.code));
    }
    return new Set(role.permissions);
  }, [role.permissions, isOwner, catalog]);

  // Filter catalog by query if present
  const filteredCatalog = useMemo(() => {
    if (!filterQuery.trim()) return catalog;
    const q = filterQuery.toLowerCase();
    return catalog.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.module.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q),
    );
  }, [catalog, filterQuery]);

  const groupedModules = useMemo(
    () => groupPermissionsByModule(filteredCatalog),
    [filteredCatalog],
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Search Filter Toolbar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          placeholder="Filter permissions in this role…"
          value={filterQuery}
          onChange={(e) => setFilterQuery(e.target.value)}
          className="pl-9 h-9 text-xs rounded-input"
        />
      </div>

      {groupedModules.length === 0 ? (
        <div className="text-center py-8 text-xs text-muted-foreground">
          No permissions match &ldquo;{filterQuery}&rdquo;.
        </div>
      ) : (
        <div className="space-y-6">
          {groupedModules.map(({ module, permissions }) => {
            const grantedInModule = permissions.filter((p) => assignedSet.has(p.code)).length;
            const totalInModule = permissions.length;

            return (
              <div
                key={module}
                className="rounded-card border border-border bg-surface overflow-hidden shadow-sm"
              >
                {/* Module Header */}
                <div className="px-4 py-3 bg-surface-faded/60 border-b border-border flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    <h4 className="text-xs font-bold text-primary">{module}</h4>
                  </div>
                  <Badge variant="outline" className="text-2xs font-semibold">
                    {grantedInModule} / {totalInModule} granted
                  </Badge>
                </div>

                {/* Permissions List */}
                <div className="divide-y divide-border">
                  {permissions.map((perm) => {
                    const isGranted = assignedSet.has(perm.code);

                    return (
                      <div
                        key={perm.code}
                        className={`p-3.5 flex items-start justify-between gap-3 text-xs transition-colors ${
                          isGranted ? 'bg-surface' : 'bg-surface-faded/20 opacity-60'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-semibold ${
                                isGranted ? 'text-primary' : 'text-muted-foreground'
                              }`}
                            >
                              {perm.name}
                            </span>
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

                        <div className="shrink-0 pt-0.5">
                          {isGranted ? (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>
                          ) : (
                            <span className="inline-block h-2 w-2 rounded-full bg-border" />
                          )}
                        </div>
                      </div>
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
