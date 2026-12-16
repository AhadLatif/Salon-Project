'use client';

import { Button } from '@salon/ui';
import { ArrowLeft, Plus } from 'lucide-react';
import Link from 'next/link';
import { WorkspaceBreadcrumbs } from '@/components/layout/workspace-breadcrumbs';
import directory from '@/components/layout/workspace-directory.module.css';
import { useSmartBack } from '@/components/layout/workspace-navigation';
import { WorkspacePageHeader } from '@/components/layout/workspace-page-header';

interface StaffListHeaderProps {
  totalCount: number;
  canInviteStaff: boolean;
  onMobileBack?: () => void;
}

export function StaffListHeader({
  totalCount,
  canInviteStaff,
  onMobileBack,
}: StaffListHeaderProps) {
  const smartBack = useSmartBack('/partner/menu');
  return (
    <WorkspacePageHeader
      context="Workspace"
      title="Team members"
      description={`${totalCount} shown. Find staff profiles and manage access to your salon.`}
      navigation={
        <>
          <div className={directory.mobileBack}>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Go back"
              onClick={onMobileBack ?? smartBack}
            >
              <ArrowLeft size={19} aria-hidden="true" />
            </Button>
          </div>
          <div className={directory.desktopBreadcrumb}>
            <WorkspaceBreadcrumbs
              items={[
                { label: 'Dashboard', href: '/partner/dashboard' },
                { label: 'Team members' },
              ]}
            />
          </div>
        </>
      }
      actions={
        canInviteStaff && (
          <Button asChild>
            <Link href="/partner/team/new">
              <Plus size={17} aria-hidden="true" /> Add team member
            </Link>
          </Button>
        )
      }
    />
  );
}
