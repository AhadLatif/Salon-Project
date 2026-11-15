'use client';

import { useSearchParams } from 'next/navigation';
import { InvitationAcceptView } from '@/features/auth/components/invitation-accept-view';

export function InvitePageClient() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  return <InvitationAcceptView token={token} />;
}
