'use client';

import { Badge } from '@salon/ui';
import { Calendar, Clock } from 'lucide-react';
import type { Permission, Role } from '../types';

interface RoleDetailOverviewProps {
  role: Role;
  catalog: Permission[];
}

export function RoleDetailOverview({ role, catalog }: RoleDetailOverviewProps) {
  const totalCatalogCount = catalog.length;
  const isOwner = role.isSystem && role.name.toLowerCase() === 'owner';
  const assignedCount = isOwner ? totalCatalogCount : role.permissions.length;
  const coveragePercent = isOwner
    ? 100
    : totalCatalogCount > 0
      ? Math.round((assignedCount / totalCatalogCount) * 100)
      : 0;

  const formattedCreated = new Date(role.createdAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const formattedUpdated = new Date(role.updatedAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-card border border-border bg-surface p-4 shadow-sm space-y-1">
          <p className="text-2xs font-semibold text-muted-foreground uppercase tracking-wider">
            Permissions Granted
          </p>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-primary">{assignedCount}</span>
            <span className="text-xs text-muted-foreground">/ {totalCatalogCount}</span>
          </div>
          <div className="flex items-center gap-1.5 pt-1 text-2xs text-muted-foreground font-medium">
            <span className="font-bold text-primary">{coveragePercent}%</span>
            <span>of full system matrix</span>
          </div>
        </div>

        <div className="rounded-card border border-border bg-surface p-4 shadow-sm space-y-1">
          <p className="text-2xs font-semibold text-muted-foreground uppercase tracking-wider">
            Coverage Scope
          </p>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-primary">{coveragePercent}%</span>
            <span className="text-xs text-muted-foreground">of catalog</span>
          </div>
          <p className="text-2xs text-muted-foreground mt-2">
            {isOwner
              ? 'Full platform authority (Superadmin)'
              : role.isSystem
                ? 'Standard platform preset'
                : 'Custom matrix access'}
          </p>
        </div>
      </div>

      {/* Profile Details Card */}
      <div className="rounded-card border border-border bg-surface p-5 shadow-sm space-y-4">
        <h3 className="text-xs font-bold text-primary uppercase tracking-wider">
          Role Information
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1">
            <span className="text-muted-foreground font-medium">Role Name</span>
            <p className="font-semibold text-primary">{role.name}</p>
          </div>

          <div className="space-y-1">
            <span className="text-muted-foreground font-medium">Classification</span>
            <div>
              <Badge
                variant={role.isSystem ? 'secondary' : 'default'}
                className="text-2xs font-semibold"
              >
                {isOwner ? 'System Superadmin' : role.isSystem ? 'System Preset' : 'Custom Role'}
              </Badge>
            </div>
          </div>

          <div className="sm:col-span-2 space-y-1">
            <span className="text-muted-foreground font-medium">Description</span>
            <p className="text-muted-foreground leading-relaxed">
              {role.description ||
                (isOwner
                  ? 'Primary account owner with complete superadmin authority across all salon operations.'
                  : 'No description provided for this role.')}
            </p>
          </div>
        </div>
      </div>

      {/* Audit Timestamps */}
      <div className="rounded-card border border-border bg-surface p-5 shadow-sm space-y-3">
        <h3 className="text-xs font-bold text-primary uppercase tracking-wider">Audit Metadata</h3>
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              <span>Created on</span>
            </span>
            <span className="font-medium text-primary">{formattedCreated}</span>
          </div>
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              <span>Last updated</span>
            </span>
            <span className="font-medium text-primary">{formattedUpdated}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
