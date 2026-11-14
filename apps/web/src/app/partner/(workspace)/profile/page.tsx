import type { Metadata } from 'next';
import { Suspense } from 'react';
import { UserProfileView } from '@/features/profile';

export const metadata: Metadata = {
  title: 'Personal Profile | Salon Workspace',
  description: 'Manage personal details, contact number, and login security credentials.',
};

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-48 items-center justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
        </div>
      }
    >
      <UserProfileView />
    </Suspense>
  );
}
