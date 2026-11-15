'use client';

import { use } from 'react';
import { RoleEditorView } from '@/features/rbac';

export function EditRoleView({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  return <RoleEditorView roleId={resolvedParams.id} />;
}
