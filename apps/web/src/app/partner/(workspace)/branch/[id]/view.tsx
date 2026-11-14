'use client';

import { use } from 'react';
import { BranchEditorView } from '@/features/branches/components/branch-editor-view';

export function EditBranchView({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  return <BranchEditorView branchId={resolvedParams.id} />;
}
