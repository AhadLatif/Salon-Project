'use client';

import { Button } from '@salon/ui';
import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useSession } from '@/features/auth/session';
import { Wordmark } from '@/features/marketplace/wordmark';
import s from './business.module.css';

export function BusinessActions({ showLogin = true }: { showLogin?: boolean }) {
  const { partnerSession, setPortal } = useSession();
  const signedIn = partnerSession.status === 'authenticated';

  return (
    <div className={s.actions}>
      <Button asChild onClick={() => setPortal('partner')}>
        <Link href={signedIn ? '/partner/dashboard' : '/partner/register'}>
          {signedIn ? 'Open workspace' : 'Set up your workspace'}
          <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </Button>
      {!signedIn && showLogin && (
        <Button asChild variant="outline" onClick={() => setPortal('partner')}>
          <Link href="/partner/login">Partner log in</Link>
        </Button>
      )}
    </div>
  );
}

export function BusinessHeader() {
  const { setPortal } = useSession();

  return (
    <header className={s.header}>
      <div className={s.headerInner}>
        <div className={s.brand}>
          <Wordmark href="/for-business" />
          <span>For business</span>
        </div>
        <nav className={s.nav} aria-label="For Business">
          <Link href="/for-business#features">Features</Link>
          <Link href="/for-business#types">Who it’s for</Link>
          <Link href="/for-business#getting-started">Getting started</Link>
        </nav>
        <Link className={s.marketplaceLink} href="/" onClick={() => setPortal('client')}>
          Marketplace
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </header>
  );
}

export function BusinessSectionHeading({
  id,
  label,
  title,
  children,
}: {
  id: string;
  label: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className={s.sectionHeading}>
      <p className={s.eyebrow}>{label}</p>
      <h2 id={id}>{title}</h2>
      <p>{children}</p>
    </div>
  );
}
