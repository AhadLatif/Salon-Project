'use client';

import { use } from 'react';
import { CustomerEditorView } from '@/features/customers/components/customer-editor-view';

export function EditCustomerView({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  return <CustomerEditorView customerId={resolvedParams.id} />;
}
