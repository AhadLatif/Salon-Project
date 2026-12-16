'use client';

import { Button } from '@salon/ui';
import { ArrowLeft, FolderPlus, Plus } from 'lucide-react';
import Link from 'next/link';
import { WorkspaceBreadcrumbs } from '@/components/layout/workspace-breadcrumbs';
import directory from '@/components/layout/workspace-directory.module.css';
import { useSmartBack } from '@/components/layout/workspace-navigation';
import { WorkspacePageHeader } from '@/components/layout/workspace-page-header';
import { useCapability } from '@/features/rbac';

export function ServicesListHeader({
  totalServices,
  isLoading,
  onOpenAddCategory,
  onMobileBack,
}: {
  totalServices: number;
  isLoading: boolean;
  onOpenAddCategory: () => void;
  onMobileBack?: () => void;
}) {
  const smartBack = useSmartBack('/partner/menu');
  const { allowed: canCreateService } = useCapability('service.create');

  return (
    <WorkspacePageHeader
      context="Catalog"
      title="Service menu"
      description={
        isLoading
          ? 'Loading services…'
          : `${totalServices} ${totalServices === 1 ? 'service' : 'services'} in your catalog. Manage treatments, prices, and durations.`
      }
      navigation={
        <>
          <div className={directory.mobileBack}>
            <Button
              type="button"
              size="icon"
              variant="ghost"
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
                { label: 'Service menu' },
              ]}
            />
          </div>
        </>
      }
      actions={
        canCreateService && (
          <>
            <Button asChild>
              <Link href="/partner/services/new">
                <Plus size={17} aria-hidden="true" /> Add service
              </Link>
            </Button>
            <Button type="button" variant="outline" onClick={onOpenAddCategory}>
              <FolderPlus size={17} aria-hidden="true" /> Add category
            </Button>
          </>
        )
      }
    />
  );
}
