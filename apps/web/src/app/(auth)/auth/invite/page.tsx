import type { Metadata } from 'next';
import { Suspense } from 'react';
import { InvitePageClient } from './invite-client';

export const metadata: Metadata = {
  title: 'Accept Team Invitation · Salon Platform',
  description: 'Accept your invitation to join a salon workspace on Salon Platform.',
};

export default function InvitePage() {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          aria-label="Loading..."
          className="flex min-h-[100dvh] items-center justify-center bg-surface"
        >
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-primary" />
        </div>
      }
    >
      <InvitePageClient />
    </Suspense>
  );
}
