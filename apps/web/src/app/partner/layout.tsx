'use client';

import type { ReactNode } from 'react';
import { BusinessProvider } from '@/features/business/context';

export default function PartnerRootLayout({ children }: { children: ReactNode }) {
  return <BusinessProvider>{children}</BusinessProvider>;
}
