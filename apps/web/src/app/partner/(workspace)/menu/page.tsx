import type { Metadata } from 'next';
import { PartnerMenuView } from '@/features/business/components/workspace-layout/partner-menu-view';

export const metadata: Metadata = {
  title: 'Menu | Salon Workspace',
  description: 'Quick access to workspace modules, locations, settings, and account options.',
};

export default function PartnerMenuPage() {
  return <PartnerMenuView />;
}
