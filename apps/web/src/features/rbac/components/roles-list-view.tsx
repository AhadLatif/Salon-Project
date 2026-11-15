'use client';

import { Button, Input } from '@salon/ui';
import {
  AlertCircle,
  ExternalLink,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { WorkspaceBreadcrumbs } from '@/components/layout/workspace-breadcrumbs';
import { WorkspaceBackButton } from '@/components/layout/workspace-navigation';
import {
  WORKSPACE_CONTENT_MAIN_CLASS,
  WorkspaceSidebarNav,
  type WorkspaceSidebarSection,
} from '@/components/layout/workspace-sidebar-nav';
import { useBusinessRoles, usePermissionsCatalog } from '../hooks';
import type { Role } from '../types';
import { RoleCard } from './role-card';
import { RoleDeleteDialog } from './role-delete-dialog';
import { RoleDetailDrawer } from './role-detail-drawer';
import { RoleEmptyState } from './role-empty-state';

const ROLE_SIDEBAR_SECTIONS: WorkspaceSidebarSection[] = [
  {
    id: 'team',
    title: 'Team access',
    items: [
      {
        id: 'roles',
        label: 'Permission roles',
        icon: ShieldCheck,
        href: '/partner/roles',
      },
    ],
  },
];

export function RolesListView() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [roleToDelete, setRoleToDelete] = useState<Role | null>(null);

  // Queries
  const { data: roles = [], isLoading, isError, error, refetch } = useBusinessRoles();
  const { data: catalog = [] } = usePermissionsCatalog();

  // Filter roles by search
  const filteredRoles = useMemo(() => {
    if (!searchQuery.trim()) return roles;
    const q = searchQuery.toLowerCase();
    return roles.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.description?.toLowerCase().includes(q) ||
        r.permissions.some((p) => p.toLowerCase().includes(q)),
    );
  }, [roles, searchQuery]);

  // Split into System / Default roles and Custom ("Other") roles
  const { defaultRoles, customRoles } = useMemo(() => {
    const defaults: Role[] = [];
    const custom: Role[] = [];

    for (const r of filteredRoles) {
      if (r.isSystem) {
        defaults.push(r);
      } else {
        custom.push(r);
      }
    }

    return { defaultRoles: defaults, customRoles: custom };
  }, [filteredRoles]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 animate-fade-in">
      {/* 1. Mobile Top Header (< md:) */}
      <div className="flex md:hidden items-center justify-between pb-1">
        <div className="flex items-center gap-2">
          <WorkspaceBackButton fallbackHref="/partner/menu" ariaLabel="Go back" />
          <h1 className="text-xl font-bold tracking-tight text-primary">Permission roles</h1>
        </div>

        <Button
          asChild
          size="sm"
          className="rounded-btn font-semibold text-xs h-8 px-3.5 gap-1 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer"
        >
          <Link href="/partner/roles/new">
            <span>Add</span>
            <Plus className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>

      {/* 2. Accessible Breadcrumbs (≥ md:) */}
      <div className="hidden md:block">
        <WorkspaceBreadcrumbs
          items={[
            { label: 'Dashboard', href: '/partner/dashboard' },
            { label: 'Team members', href: '/partner/team' },
            { label: 'Permission roles' },
          ]}
        />
      </div>

      {/* 3. Main 2-Column Split for Desktop (≥ lg:) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Sidebar: Team Settings Sub-navigation (≥ lg:) */}
        <WorkspaceSidebarNav
          sections={ROLE_SIDEBAR_SECTIONS}
          activeId="roles"
          ariaLabel="Team access navigation"
          footerSlot={
            <div className="rounded-card border border-border bg-surface p-4 shadow-sm">
              <p className="px-2 pb-2 text-2xs font-bold uppercase tracking-wider text-muted-foreground">
                Shortcuts
              </p>
              <div className="space-y-1">
                <Link
                  href="/partner/team"
                  className="flex items-center justify-between gap-2 min-h-[42px] rounded-md px-3.5 py-2.5 text-xs font-medium text-gray-600 hover:bg-surface-faded hover:text-primary transition-colors duration-150"
                >
                  <span>Team members</span>
                  <ExternalLink
                    className="h-3.5 w-3.5 text-muted-foreground shrink-0"
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  href="/partner/team"
                  className="flex items-center justify-between gap-2 min-h-[42px] rounded-md px-3.5 py-2.5 text-xs font-medium text-gray-600 hover:bg-surface-faded hover:text-primary transition-colors duration-150"
                >
                  <span>Scheduled shifts</span>
                  <ExternalLink
                    className="h-3.5 w-3.5 text-muted-foreground shrink-0"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>
          }
        />

        {/* Right Canvas: Permission Roles Header & Stacked Cards */}
        <div className={`${WORKSPACE_CONTENT_MAIN_CLASS} space-y-6`}>
          {/* Mobile Subtitle (< md:) */}
          <p className="text-xs text-muted-foreground md:hidden">
            Choose what areas are accessible to each permission role.{' '}
            <a
              href="https://www.fresha.com/help-center/knowledge-base/team/100687-create-permission-roles"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-primary underline underline-offset-2 hover:text-gray-700"
            >
              Read permission roles guide
            </a>
          </p>

          {/* Desktop Title & Action Header (≥ md:) */}
          <div className="hidden md:flex md:items-center md:justify-between gap-4 pb-2">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-primary">Permission roles</h1>
              <p className="text-xs text-muted-foreground mt-1">
                Choose what areas are accessible to each permission role.{' '}
                <a
                  href="https://www.fresha.com/help-center/knowledge-base/team/100687-create-permission-roles"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-primary underline underline-offset-2 hover:text-gray-700"
                >
                  Read permission roles guide
                </a>
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                asChild
                className="rounded-btn text-xs font-semibold h-9 px-4 gap-1.5 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer shadow-sm"
              >
                <Link href="/partner/roles/new">
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </Link>
              </Button>
            </div>
          </div>

          {/* Search Bar */}
          <div className="relative max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search permission roles…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-10 text-xs rounded-input"
            />
          </div>

          {/* Content Body */}
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-xs text-muted-foreground font-semibold">
                Loading permission roles…
              </p>
            </div>
          ) : isError ? (
            <div className="rounded-card border border-danger/30 bg-danger/5 p-6 text-center space-y-3">
              <AlertCircle className="h-8 w-8 text-danger mx-auto" />
              <h3 className="text-sm font-bold text-primary">Unable to load roles</h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                {error instanceof Error ? error.message : 'A network error occurred.'}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => refetch()}
                className="rounded-btn text-xs font-semibold h-8 px-4 gap-1.5 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Try again</span>
              </Button>
            </div>
          ) : filteredRoles.length === 0 ? (
            <RoleEmptyState
              hasFilters={Boolean(searchQuery.trim())}
              onClearFilters={() => setSearchQuery('')}
            />
          ) : (
            <div className="space-y-8">
              {/* Default / Templated System Roles Stack */}
              <div className="space-y-3">
                {defaultRoles.map((role) => (
                  <RoleCard
                    key={role.id}
                    role={role}
                    catalog={catalog}
                    isDefault={role.name.toLowerCase() === 'medium'}
                    onSelect={setSelectedRole}
                    onRequestDelete={setRoleToDelete}
                  />
                ))}
              </div>

              {/* Custom Roles ("Other") Section */}
              <div className="space-y-3 pt-2">
                <h2 className="text-base font-bold text-primary tracking-tight">Other</h2>

                {customRoles.length === 0 ? (
                  <div className="rounded-card border border-dashed border-border p-6 text-center text-xs text-muted-foreground bg-surface-faded/20">
                    No custom roles created yet. Click "Add" above to create one.
                  </div>
                ) : (
                  customRoles.map((role) => (
                    <RoleCard
                      key={role.id}
                      role={role}
                      catalog={catalog}
                      onSelect={setSelectedRole}
                      onRequestDelete={setRoleToDelete}
                    />
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Detail Slide-Over Drawer for Inspection */}
      <RoleDetailDrawer
        role={selectedRole}
        catalog={catalog}
        isOpen={Boolean(selectedRole)}
        onClose={() => setSelectedRole(null)}
      />

      {/* Delete Confirmation Dialog */}
      <RoleDeleteDialog
        role={roleToDelete}
        isOpen={Boolean(roleToDelete)}
        onClose={() => setRoleToDelete(null)}
      />
    </div>
  );
}
