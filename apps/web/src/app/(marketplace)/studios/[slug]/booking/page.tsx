import { notFound, redirect } from 'next/navigation';
import { getSampleRepeatVisit } from '@/features/marketplace/book-again-data';
import { BookingPreview } from '@/features/marketplace/booking-preview';
import { createPreviewDays, getPreviewService } from '@/features/marketplace/booking-preview-data';
import { getStudio } from '@/features/marketplace/catalogue';

export const metadata = { title: 'Booking preview' };

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    service?: string | string[];
    from?: string | string[];
    repeat?: string | string[];
  }>;
};

export default async function StudioBookingPage({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const studio = getStudio(slug);
  if (!studio) notFound();

  const service = getPreviewService(studio.services, query.service);
  if (!service) redirect(`/studios/${studio.slug}#studio-services-heading`);

  return (
    <BookingPreview
      studio={studio}
      service={service}
      days={createPreviewDays()}
      fromSaved={query.from === 'saved'}
      repeatVisit={getSampleRepeatVisit(query.repeat, studio.slug, service)}
    />
  );
}
