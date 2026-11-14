'use client';

import { Badge, Button, Sheet, SheetContent, SheetDescription, SheetTitle } from '@salon/ui';
import { Edit2, Lock, Shield, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { Permission, Role } from '../types';
import { RoleDetailOverview } from './role-detail-overview';
import { RoleDetailPermissions } from './role-detail-permissions';

interface RoleDetailDrawerProps {
  role: Role | null;
  catalog: Permission[];
  isOpen: boolean;
  onClose: () => void;
}

type DrawerTab = 'overview' | 'permissions';

export function RoleDetailDrawer({ role, catalog, isOpen, onClose }: RoleDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<DrawerTab>('overview');

  if (!role) return null;

  const isOwner = role.isSystem && role.name.toLowerCase() === 'owner';
  const displayPermsCount = isOwner ? catalog.length : role.permissions.length;

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        hideCloseButton
        className="w-full sm:max-w-xl md:max-w-2xl lg:max-w-3xl p-0 gap-0 border-l border-border bg-surface flex flex-col h-full focus:outline-none"
      >
        {/* Desktop External Floating Close Button */}
        <div className="hidden md:flex absolute -left-12 top-5 z-50">
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-9 w-9 rounded-full bg-surface text-primary shadow-md hover:bg-surface-faded border border-border cursor-pointer transition-colors"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Mobile Clean Top-Right Close Button */}
        <div className="flex md:hidden absolute right-3.5 top-3.5 z-50">
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-8 w-8 rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded cursor-pointer transition-colors"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Accessible Hidden Headers */}
        <div className="sr-only">
          <SheetTitle>{role.name} Details</SheetTitle>
          <SheetDescription>Inspect role configuration and assigned permissions</SheetDescription>
        </div>

        {/* Responsive 2-Column Body */}
        <div className="flex-1 flex flex-col md:flex-row h-full overflow-hidden">
          {/* Left Column: Identity & Navigation Sidebar */}
          <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-border p-6 flex flex-col gap-6 shrink-0 bg-surface">
            {/* Identity Header */}
            <div className="space-y-3">
              <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-surface-faded border-2 border-primary/60 text-primary font-bold text-lg shadow-sm">
                <Shield className="h-7 w-7" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-primary truncate">{role.name}</h2>
                <div className="flex items-center gap-2 mt-1">
                  <Badge
                    variant={role.isSystem ? 'secondary' : 'default'}
                    className="text-2xs font-semibold"
                  >
                    {isOwner ? 'System Superadmin' : role.isSystem ? 'System Preset' : 'Custom'}
                  </Badge>
                  <span className="text-2xs text-muted-foreground">{displayPermsCount} perms</span>
                </div>
              </div>
            </div>

            {/* Quick Action Button */}
            {!role.isSystem ? (
              <Button
                asChild
                size="sm"
                className="w-full rounded-btn font-semibold text-xs h-9 gap-1.5 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer"
              >
                <Link href={`/partner/roles/${role.id}`}>
                  <Edit2 className="h-3.5 w-3.5" />
                  <span>Edit permissions</span>
                </Link>
              </Button>
            ) : isOwner ? (
              <div className="p-2.5 rounded-input bg-surface-faded border border-border flex items-center gap-2 text-2xs text-muted-foreground">
                <Shield className="h-3.5 w-3.5 text-primary shrink-0" />
                <span>Superadmin (Full bypass)</span>
              </div>
            ) : (
              <div className="p-2.5 rounded-input bg-surface-faded border border-border flex items-center gap-2 text-2xs text-muted-foreground">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>System preset (read-only)</span>
              </div>
            )}

            {/* Navigation Tabs */}
            <div className="flex md:flex-col gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-pill md:rounded-btn text-left transition-colors duration-150 cursor-pointer shrink-0 ${
                  activeTab === 'overview'
                    ? 'bg-primary text-primary-foreground font-bold shadow-sm'
                    : 'bg-surface-faded/60 border border-border/40 text-muted-foreground hover:text-primary hover:bg-surface-faded'
                }`}
              >
                Overview
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('permissions')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-pill md:rounded-btn text-left transition-colors duration-150 cursor-pointer shrink-0 flex items-center justify-between ${
                  activeTab === 'permissions'
                    ? 'bg-primary text-primary-foreground font-bold shadow-sm'
                    : 'bg-surface-faded/60 border border-border/40 text-muted-foreground hover:text-primary hover:bg-surface-faded'
                }`}
              >
                <span>Permissions Matrix</span>
                <span
                  className={`text-2xs font-semibold px-1.5 py-0.5 rounded-pill leading-none ml-1.5 ${
                    activeTab === 'permissions'
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : 'bg-surface border border-border text-muted-foreground'
                  }`}
                >
                  {displayPermsCount}
                </span>
              </button>
            </div>
          </div>

          {/* Right Column: Tab Content Canvas */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
            {/* Sticky Tab Header */}
            <div className="pb-4 border-b border-border">
              <h3 className="text-base font-bold text-primary">
                {activeTab === 'overview' ? 'Role Overview' : 'Assigned Permissions'}
              </h3>
              <p className="text-xs text-muted-foreground">
                {activeTab === 'overview'
                  ? 'Configuration details and coverage scope'
                  : 'Granular workspace privileges allocated to this role'}
              </p>
            </div>

            {/* Active Tab Panel */}
            {activeTab === 'overview' && <RoleDetailOverview role={role} catalog={catalog} />}
            {activeTab === 'permissions' && <RoleDetailPermissions role={role} catalog={catalog} />}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
