import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BusinessSettingsView } from '@/features/business/components/business-settings-view';

export const metadata: Metadata = {
  title: 'Workspace Settings | Salon Partner',
  description: 'Manage your salon business identity, personal profile, and account security.',
};

export default function BusinessSettingsPage() {
  return (
    <Suspense
      fallback={
        <div
          className="flex h-48 items-center justify-center"
          role="status"
          aria-label="Loading settings"
        >
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
        </div>
      }
    >
      <BusinessSettingsView />
    </Suspense>
  );
}
