import { Button, Card } from '@salon/ui';
import { CalendarDays, Clock3, MapPin } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import visits from './book-again.module.css';
import type { Studio } from './catalogue';
import home from './home.module.css';
import { marketplaceTimeLabel } from './marketplace-locale';
import s from './my-bookings.module.css';
import {
  type BookingView,
  bookingViews,
  getPreviewBookings,
  type PreviewBooking,
} from './my-bookings-preview';
import { MarketplaceBackLink } from './marketplace-back-link';
import { VisitsPreviewNav } from './visits-preview-nav';
import { CustomerActivityLink } from './customer-activity-link';
import { Wordmark } from './wordmark';

const labels = { upcoming: 'Upcoming', past: 'Past' } as const;
const hrefs = { upcoming: '/my-bookings', past: '/my-bookings?view=past' } as const;

function BookingCard({
  booking,
  studio,
  view,
}: {
  booking: PreviewBooking;
  studio: Studio;
  view: BookingView;
}) {
  return (
    <Card className={visits.visitCard}>
      <div className={visits.visitLead}>
        <div className={visits.photo}>
          <Image src={studio.image} alt="" fill sizes="56px" />
        </div>
        <div>
          <p className={visits.label}>{view === 'upcoming' ? 'Sample upcoming visit' : 'Sample completed visit'}</p>
          <h3 className={s.service}>{booking.service}</h3>
          <p className={visits.meta}>{studio.name}</p>
        </div>
      </div>
      <div className={s.details}>
        <p className={visits.when}>
          <MapPin size={16} aria-hidden="true" /> {studio.area}, {studio.city}
        </p>
        <p className={visits.when}>
          <CalendarDays size={16} aria-hidden="true" />
          <time dateTime={booking.date}>{booking.dateLabel}</time>
        </p>
        <p className={visits.when}>
          <Clock3 size={16} aria-hidden="true" /> {booking.time} · {marketplaceTimeLabel}
        </p>
      </div>
      <Button asChild variant="outline">
        <Link href={`/studios/${studio.slug}`} aria-label={`View studio: ${studio.name}`}>
          View studio
        </Link>
      </Button>
    </Card>
  );
}

export function MyBookingsPage({ view }: { view: BookingView }) {
  const bookings = getPreviewBookings();
  const total = bookings.upcoming.length + bookings.past.length;
  const current = bookings[view];

  return (
    <div className={home.home}>
      <header className={home.header}>
        <div className={home.bar}>
          <Wordmark />
          <div className={home.account}>
            <CustomerActivityLink current />
          </div>
        </div>
      </header>
      <main className={home.savedPage}>
        <Button asChild variant="ghost" className={home.savedBack}>
          <MarketplaceBackLink fallback="/#studios" />
        </Button>
        <VisitsPreviewNav current="my-bookings" />
        <h1>My bookings</h1>
        <p className={home.savedHelp}>See where your visits are scheduled and when to arrive.</p>
        <p className={visits.notice}>
          <strong>Preview only.</strong> These are sample appointments, not bookings from your
          account. No real appointments were created.
        </p>
        <section className={s.schedule} aria-labelledby="schedule-heading">
          <div className={s.scheduleHead}>
            <h2 id="schedule-heading">Your schedule</h2>
            <p>{total} sample {total === 1 ? 'booking' : 'bookings'} total</p>
          </div>
          <nav className={visits.nav} aria-label="Booking status">
            {bookingViews.map((key) => (
              <Link key={key} href={hrefs[key]} aria-current={view === key ? 'page' : undefined}>
                {labels[key]} ({bookings[key].length})
              </Link>
            ))}
          </nav>
          {current.length > 0 ? (
            <ul className={visits.visits} aria-label={`${labels[view]} sample bookings`}>
              {current.map(({ booking, studio }) => (
                <li key={booking.id}>
                  <BookingCard booking={booking} studio={studio} view={view} />
                </li>
              ))}
            </ul>
          ) : (
            <p className={home.savedHelp}>No {view} sample bookings.</p>
          )}
        </section>
      </main>
    </div>
  );
}
