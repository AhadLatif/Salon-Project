'use client';

import { Button, Card } from '@salon/ui';
import { Heart } from 'lucide-react';
import Link from 'next/link';
import { useRef } from 'react';
import { AccountMenu } from './account-menu';
import { previewStudios } from './catalogue';
import { useDiscovery } from './discovery-state';
import s from './home.module.css';
import { CustomerActivityLink } from './customer-activity-link';
import { StudioGrid } from './studio-grid';
import { MarketplaceBackLink } from './marketplace-back-link';
import { VisitsPreviewNav } from './visits-preview-nav';
import { Wordmark } from './wordmark';

export function SavedStudiosPage() {
  const { saved, toggle } = useDiscovery();
  const studios = previewStudios.filter(({ slug }) => saved.includes(slug));
  const heading = useRef<HTMLHeadingElement>(null);

  function removeStudio(slug: string) {
    toggle(slug);
    heading.current?.focus({ preventScroll: true });
  }

  return (
    <div className={s.home}>
      <header className={s.header}>
        <div className={s.bar}>
          <Wordmark />
          <div className={s.account}>
            <CustomerActivityLink />
            <AccountMenu />
          </div>
        </div>
      </header>
      <main className={s.savedPage}>
        <Button asChild variant="ghost" className={s.savedBack}>
          <MarketplaceBackLink fallback="/#studios" />
        </Button>
        <VisitsPreviewNav current="saved" />
        <h1 ref={heading} tabIndex={-1}>
          Saved studios
        </h1>
        <p className={s.savedHelp} role="status">
          {studios.length
            ? `${studios.length} ${studios.length === 1 ? 'studio' : 'studios'} saved in this browser.`
            : 'Keep the studios you want to come back to in one place.'}
        </p>
        {studios.length ? (
          <StudioGrid studios={studios} saved={saved} onSave={removeStudio} fromSaved />
        ) : (
          <Card className={s.savedEmpty}>
            <span className={s.savedIcon}>
              <Heart size={23} aria-hidden="true" />
            </span>
            <h2>No saved studios yet</h2>
            <p>Tap the heart on a studio card, then come back here to find it again.</p>
            <Button asChild>
              <Link href="/#studios">Browse studios</Link>
            </Button>
          </Card>
        )}
      </main>
    </div>
  );
}
