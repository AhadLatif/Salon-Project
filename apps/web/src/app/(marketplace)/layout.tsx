import type { ReactNode } from 'react';
import { DiscoveryProvider } from '@/features/marketplace/discovery-state';
import { SiteFooter } from '@/features/marketplace/site-footer';
export default function MarketplaceLayout({ children }: { children: ReactNode }) {
  return (
    <DiscoveryProvider>
      {children}
      <SiteFooter />
    </DiscoveryProvider>
  );
}
