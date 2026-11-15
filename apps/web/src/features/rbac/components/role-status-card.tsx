'use client';

import { Badge, Button } from '@salon/ui';
import { Calendar, Lock, Shield, Trash2 } from 'lucide-react';
import type { Role } from '../types';

interface RoleStatusCardProps {
  role?: Role | null;
  permissionsCount?: number;
  onRequestDelete?: () => void;
}

export function RoleStatusCard({
  role,
  permissionsCount = 0,
  onRequestDelete,
}: RoleStatusCardProps) {
  if (!role) return null;

  const formattedCreated = new Date(role.createdAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="space-y-4 rounded-card border border-border bg-surface p-4 shadow-sm text-xs">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <span className="font-semibold text-muted-foreground">Role Type</span>
        <Badge variant={role.isSystem ? 'secondary' : 'default'} className="text-2xs font-bold">
          {role.isSystem ? 'System Role' : 'Custom Role'}
        </Badge>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-muted-foreground flex items-center gap-1.5">
          <Shield className="h-3.5 w-3.5 text-primary" />
          <span>Active permissions</span>
        </span>
        <span className="font-bold text-primary">{permissionsCount}</span>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-muted-foreground flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
          <span>Created</span>
        </span>
        <span className="text-muted-foreground font-medium">{formattedCreated}</span>
      </div>

      {role.isSystem ? (
        <div className="pt-2 border-t border-border flex items-start gap-2 text-2xs text-muted-foreground bg-surface-faded p-2 rounded-input">
          <Lock className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
          <p>
            System roles provide standard default configurations. Name is fixed, but you can
            customize permissions.
          </p>
        </div>
      ) : onRequestDelete ? (
        <div className="pt-2 border-t border-border">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRequestDelete}
            className="w-full text-xs font-semibold text-danger border-danger/30 hover:bg-danger/5 hover:border-danger rounded-btn h-9 gap-1.5 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete role</span>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
