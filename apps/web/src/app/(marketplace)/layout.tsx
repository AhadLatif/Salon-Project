import type { ReactNode } from 'react';
import { DiscoveryProvider } from '@/features/marketplace/discovery-state';
import { MarketplaceHistory } from '@/features/marketplace/marketplace-history';
import { SiteFooter } from '@/features/marketplace/site-footer';
export default function MarketplaceLayout({ children }: { children: ReactNode }) {
  return (
    <DiscoveryProvider>
      <MarketplaceHistory>
        {children}
        <SiteFooter />
      </MarketplaceHistory>
    </DiscoveryProvider>
  );
}
