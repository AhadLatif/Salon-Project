'use client';

import { Suspense } from 'react';
import { RoleWizardView } from '@/features/rbac';

export function NewRoleView() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface" />}>
      <RoleWizardView />
    </Suspense>
  );
}
