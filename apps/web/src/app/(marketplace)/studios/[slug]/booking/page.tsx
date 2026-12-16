import { notFound, redirect } from 'next/navigation';
import { BookingPreview } from '@/features/marketplace/booking-preview';
import { createPreviewDays, getPreviewService } from '@/features/marketplace/booking-preview-data';
import { getStudio } from '@/features/marketplace/catalogue';

export const metadata = { title: 'Booking preview | Salon Ahat' };

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ service?: string | string[] }>;
};

export default async function StudioBookingPage({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const studio = getStudio(slug);
  if (!studio) notFound();

  const service = getPreviewService(studio.services, query.service);
  if (!service) redirect(`/studios/${studio.slug}#studio-services-heading`);

  return <BookingPreview studio={studio} service={service} days={createPreviewDays()} />;
}
