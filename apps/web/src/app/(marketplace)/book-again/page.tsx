import type { Metadata } from 'next';
import { BookAgainPage } from '@/features/marketplace/book-again-page';

export const metadata: Metadata = { title: 'Book again preview' };

export default function BookAgainRoute() {
  return <BookAgainPage />;
}
