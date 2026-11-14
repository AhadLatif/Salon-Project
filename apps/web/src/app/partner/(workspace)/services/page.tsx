import type { Metadata } from 'next';
import { ServicesListView } from '@/features/services';

export const metadata: Metadata = {
  title: 'Service Menu | Catalog | Salon Workspace',
  description: 'View and manage the treatment services offered by your salon business.',
};

export default function ServicesPage() {
  return <ServicesListView />;
}
