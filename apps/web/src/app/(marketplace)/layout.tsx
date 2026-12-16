import type { ReactNode } from 'react';
import { DiscoveryProvider } from '@/features/marketplace/discovery-state';
export default function MarketplaceLayout({ children }: { children: ReactNode }) {
  return <DiscoveryProvider>{children}</DiscoveryProvider>;
}
