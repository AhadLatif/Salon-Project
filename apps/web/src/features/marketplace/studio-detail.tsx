'use client';
import { Button, Card } from '@salon/ui';
import { ArrowLeft, Heart, MapPin } from 'lucide-react';
import Link from 'next/link';
import { AccountMenu } from './account-menu';
import { previewStudios, type Studio } from './catalogue';
import s from './detail.module.css';
import { useDiscovery } from './discovery-state';
import home from './home.module.css';
import { ShareStudio } from './share-studio';
import { StudioGallery } from './studio-gallery';
import { StudioGrid } from './studio-grid';
import { Wordmark } from './wordmark';

export function StudioDetail({ studio }: { studio: Studio }) {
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
            <AccountMenu />
          </div>
        </div>
      </header>
      <main className={`${s.page} ahat-fade`}>
        <div className={s.intro}>
          <Link className={s.back} href="/#studios">
            <ArrowLeft size={16} />
            Back to studios
          </Link>
          <div className={s.head}>
            <div>
              <h1>{studio.name}</h1>
              <p>
                <MapPin size={16} />
                {studio.area}, New York <span>·</span> {studio.category}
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
        <div className={s.columns}>
          <section>
            <h2>Services</h2>
            <ul>
              {studio.services.map((service) => (
                <li key={service}>{service}</li>
              ))}
            </ul>
          </section>
          <aside>
            <Card className={s.summary}>
              <p>Services from</p>
              <strong>${studio.startingPrice}</strong>
              <p>This is a sample studio. Online booking isn’t available yet.</p>
            </Card>
          </aside>
        </div>
        <section>
          <h2>Similar studios</h2>
          <StudioGrid studios={related} saved={saved} onSave={toggle} />
        </section>
      </main>
    </div>
  );
}
