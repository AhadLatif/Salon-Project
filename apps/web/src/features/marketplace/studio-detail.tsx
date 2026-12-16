'use client';
import { Button } from '@salon/ui';
import { ArrowLeft, Heart, MapPin } from 'lucide-react';
import Link from 'next/link';
import { AccountMenu } from './account-menu';
import { previewStudios, type Studio } from './catalogue';
import s from './detail.module.css';
import { useDiscovery } from './discovery-state';
import home from './home.module.css';
import { SavedStudiosLink } from './saved-studios-link';
import { ShareStudio } from './share-studio';
import { StudioGallery } from './studio-gallery';
import { StudioGrid } from './studio-grid';
import { StudioProducts } from './studio-products';
import { StudioServicePicker } from './studio-service-picker';
import { Wordmark } from './wordmark';

export function StudioDetail({
  studio,
  initialService,
  fromSaved,
}: {
  studio: Studio;
  initialService: string | null;
  fromSaved: boolean;
}) {
  const { saved, toggle } = useDiscovery();
  const selected = saved.includes(studio.slug);
  const related = previewStudios.filter(
    (item) => item.slug !== studio.slug && item.category === studio.category,
  );
  return (
    <div className={home.home}>
      <header className={home.header}>
        <div className={home.bar}>
          <Wordmark />
          <div className={home.account}>
            <Link href="/for-business">For Business</Link>
            <SavedStudiosLink count={saved.length} />
            <AccountMenu />
          </div>
        </div>
      </header>
      <main className={`${s.page} ahat-fade`}>
        <div className={s.intro}>
          <Link className={s.back} href={fromSaved ? '/saved' : '/#studios'}>
            <ArrowLeft size={16} aria-hidden="true" />
            {fromSaved ? 'Back to saved studios' : 'Back to studios'}
          </Link>
          <div className={s.head}>
            <div>
              <h1>{studio.name}</h1>
              <p>
                <MapPin size={16} />
                {studio.area}, {studio.city} <span>·</span> {studio.category}
              </p>
            </div>
            <div className={s.actions}>
              <ShareStudio name={studio.name} />
              <Button
                variant="outline"
                size="lg"
                type="button"
                aria-label={selected ? 'Saved' : 'Save'}
                aria-pressed={selected}
                onClick={() => toggle(studio.slug)}
              >
                <Heart size={18} fill={selected ? 'currentColor' : 'none'} />
                <span>{selected ? 'Saved' : 'Save'}</span>
              </Button>
            </div>
          </div>
        </div>
        <StudioGallery studio={studio} />
        <section className={s.about} aria-labelledby="about-studio">
          <h2 id="about-studio">About this studio</h2>
          <p>{studio.description}</p>
        </section>
        <StudioServicePicker
          key={studio.slug + (initialService ?? '')}
          studio={studio}
          initialService={initialService}
          fromSaved={fromSaved}
        />
        <StudioProducts products={studio.products} />
        <section>
          <h2>Similar studios</h2>
          <StudioGrid studios={related} saved={saved} onSave={toggle} />
        </section>
      </main>
    </div>
  );
}
