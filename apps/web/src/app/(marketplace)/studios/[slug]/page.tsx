import { notFound } from 'next/navigation';
import { getStudio } from '@/features/marketplace/catalogue';
import { StudioDetail } from '@/features/marketplace/studio-detail';

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const studio = getStudio((await params).slug);
  return {
    title: { absolute: studio ? `${studio.name} · Salon Ahat` : 'Studio not found · Salon Ahat' },
  };
}
export default async function StudioPage({ params }: Props) {
  const studio = getStudio((await params).slug);
  if (!studio) notFound();
  return <StudioDetail studio={studio} />;
}
