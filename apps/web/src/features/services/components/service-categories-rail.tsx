'use client';

import { Plus } from 'lucide-react';
import {
  WorkspaceMobileTabRail,
  type WorkspaceSidebarItem,
  WorkspaceSidebarNav,
} from '@/components/layout/workspace-sidebar-nav';
import { useCapability } from '@/features/rbac';
import { serviceAccess } from '../access';
import type { ServiceCategory } from '../types';

interface ServiceCategoriesRailProps {
  categories: ServiceCategory[];
  totalServicesCount: number;
  categoryCounts: Record<string, number>;
  selectedCategoryId: string;
  onSelectCategory: (id: string) => void;
  onOpenAddCategory: () => void;
}

export function ServiceCategoriesRail({
  categories,
  totalServicesCount,
  categoryCounts,
  selectedCategoryId,
  onSelectCategory,
  onOpenAddCategory,
}: ServiceCategoriesRailProps) {
  const { allowed: canCreateCategory } = useCapability(serviceAccess.create);

  const items: WorkspaceSidebarItem[] = [
    {
      id: 'all',
      label: 'All categories',
      badge: totalServicesCount,
      onClick: () => onSelectCategory('all'),
    },
    ...categories.map((cat) => ({
      id: cat.id,
      label: cat.name,
      badge: categoryCounts[cat.id] || 0,
      onClick: () => onSelectCategory(cat.id),
    })),
  ];

  return (
    <>
      <WorkspaceMobileTabRail
        items={items}
        activeId={selectedCategoryId}
        ariaLabel="Service categories"
        trailingSlot={
          canCreateCategory ? (
            <button
              type="button"
              onClick={onOpenAddCategory}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-pill text-primary hover:bg-surface-faded border border-dashed border-border shrink-0 cursor-pointer transition-colors"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Category</span>
            </button>
          ) : undefined
        }
      />

      <WorkspaceSidebarNav
        sections={[{ id: 'categories', title: 'Categories', items }]}
        activeId={selectedCategoryId}
        ariaLabel="Service categories"
        cardFooter={
          canCreateCategory ? (
            <button
              type="button"
              onClick={onOpenAddCategory}
              className="w-full flex items-center gap-2 min-h-[42px] rounded-md px-3.5 py-2.5 text-xs font-semibold text-primary hover:bg-surface-faded transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add category</span>
            </button>
          ) : undefined
        }
      />
    </>
  );
}
