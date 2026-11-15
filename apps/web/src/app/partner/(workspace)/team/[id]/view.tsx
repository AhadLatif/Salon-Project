'use client';

import { use } from 'react';
import { StaffEditorView } from '@/features/staff/components/staff-editor-view';

export function StaffDetailView({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  return <StaffEditorView staffMemberId={resolvedParams.id} />;
}
