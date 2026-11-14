'use client';

import { Badge, Button } from '@salon/ui';
import { ChevronRight, Shield } from 'lucide-react';
import type { Role } from '../types';

interface RoleTableProps {
  roles: Role[];
  onSelect: (role: Role) => void;
}

export function RoleTable({ roles, onSelect }: RoleTableProps) {
  return (
    <div className="rounded-card border border-border bg-surface overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-surface-faded/50 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
              <th className="py-3 px-4">Role Profile</th>
              <th className="py-3 px-4">Classification</th>
              <th className="py-3 px-4">Permissions</th>
              <th className="py-3 px-4">Created</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-xs">
            {roles.map((role) => {
              const formattedCreated = new Date(role.createdAt).toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              });

              return (
                <tr
                  key={role.id}
                  onClick={() => onSelect(role)}
                  className="hover:bg-surface-faded/50 transition-colors cursor-pointer group"
                >
                  {/* Name & Description */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-faded border border-border text-primary font-bold text-xs shadow-sm">
                        <Shield className="h-4 w-4" />
                      </div>
                      <div>
                        <span className="font-bold text-primary group-hover:underline">
                          {role.name}
                        </span>
                        {role.description && (
                          <p className="text-2xs text-muted-foreground line-clamp-1 max-w-xs mt-0.5">
                            {role.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Classification */}
                  <td className="py-3.5 px-4">
                    <Badge
                      variant={role.isSystem ? 'secondary' : 'default'}
                      className="text-2xs font-semibold"
                    >
                      {role.isSystem && role.name.toLowerCase() === 'owner'
                        ? 'Superadmin'
                        : role.isSystem
                          ? 'System'
                          : 'Custom'}
                    </Badge>
                  </td>

                  {/* Permissions count */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-primary">
                        {role.isSystem && role.name.toLowerCase() === 'owner'
                          ? 'All (100%)'
                          : role.permissions.length}
                      </span>
                      <span className="text-2xs text-muted-foreground">
                        {role.isSystem && role.name.toLowerCase() === 'owner'
                          ? 'superadmin'
                          : 'allocated'}
                      </span>
                    </div>
                  </td>

                  {/* Created Date */}
                  <td className="py-3.5 px-4 text-muted-foreground font-medium">
                    {formattedCreated}
                  </td>

                  {/* Action */}
                  <td className="py-3.5 px-4 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="rounded-btn text-xs font-semibold h-8 px-2.5 gap-1 text-primary hover:bg-surface-faded cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelect(role);
                      }}
                    >
                      <span>View</span>
                      <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
