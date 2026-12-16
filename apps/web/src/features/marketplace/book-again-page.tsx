import { Button, Card } from '@salon/ui';
import { Clock3, RotateCcw } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import s from './book-again.module.css';
import { getSampleRepeatHref, type SampleVisit, sampleVisits } from './book-again-data';
import { getStudio, type Studio } from './catalogue';
import { marketplaceTimeLabel } from './marketplace-locale';
import home from './home.module.css';
import { MarketplaceBackLink } from './marketplace-back-link';
import { VisitsPreviewNav } from './visits-preview-nav';
import { CustomerActivityLink } from './customer-activity-link';
import { Wordmark } from './wordmark';

function PastVisitCard({ visit, studio }: { visit: SampleVisit; studio: Studio }) {
  return (
    <Card className={s.visitCard}>
      <div className={s.visitLead}>
        <div className={s.photo}>
          <Image src={studio.image} alt="" fill sizes="64px" />
        </div>
        <div>
          <p className={s.label}>Sample completed visit</p>
          <h2>{visit.service}</h2>
          <p className={s.meta}>
            {studio.name} · {studio.area}
          </p>
        </div>
      </div>
      <p className={s.when}>
        <Clock3 size={16} aria-hidden="true" />
        <time dateTime={visit.date}>{visit.dateLabel}</time>
        <span>· {visit.time} {marketplaceTimeLabel}</span>
      </p>
      <Button asChild>
        <Link
          href={getSampleRepeatHref(visit)}
          aria-label={`Book again: ${visit.service} at ${studio.name}`}
        >
          <RotateCcw size={16} aria-hidden="true" /> Book again
        </Link>
      </Button>
    </Card>
  );
}

export function BookAgainPage() {
  const visits = sampleVisits.flatMap((visit) => {
    const studio = getStudio(visit.studioSlug);
    return studio?.services.includes(visit.service) ? [{ studio, visit }] : [];
  });

  return (
    <div className={home.home}>
      <header className={home.header}>
        <div className={home.bar}>
          <Wordmark />
          <div className={home.account}>
            <CustomerActivityLink />
          </div>
        </div>
      </header>
      <main className={home.savedPage}>
        <Button asChild variant="ghost" className={home.savedBack}>
          <MarketplaceBackLink fallback="/#studios" />
        </Button>
        <VisitsPreviewNav current="book-again" />
        <h1>Book again</h1>
        <p className={home.savedHelp}>
          Start with the same studio and service, then choose a new date and time.
        </p>
        <p className={s.notice}>
          <strong>Preview only.</strong> These are sample visits, not your appointment history.
          Nothing will be booked.
        </p>
        <ul className={s.visits} aria-label="Sample completed visits">
          {visits.map(({ studio, visit }) => (
            <li key={visit.id}>
              <PastVisitCard studio={studio} visit={visit} />
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
