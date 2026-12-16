import type { Metadata } from 'next';
import { SavedStudiosPage } from '@/features/marketplace/saved-studios-page';

export const metadata: Metadata = { title: 'Saved studios' };

export default function SavedRoute() {
  return <SavedStudiosPage />;
}
