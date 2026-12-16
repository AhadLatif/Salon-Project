import type { Metadata } from 'next';
import { MyBookingsPage } from '@/features/marketplace/my-bookings-page';
import { getBookingView } from '@/features/marketplace/my-bookings-preview';

export const metadata: Metadata = { title: 'My bookings preview' };

export default async function MyBookingsRoute({
  searchParams,
}: {
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  return <MyBookingsPage view={getBookingView((await searchParams).view)} />;
}
