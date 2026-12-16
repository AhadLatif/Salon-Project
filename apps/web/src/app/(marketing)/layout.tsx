import type { ReactNode } from 'react';
import { SiteFooter } from '@/features/marketplace/site-footer';
import s from './business.module.css';
import { BusinessHeader } from './business-components';

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className={s.shell}>
      <BusinessHeader />
      <main className={s.main}>{children}</main>
      <SiteFooter />
    </div>
  );
}
