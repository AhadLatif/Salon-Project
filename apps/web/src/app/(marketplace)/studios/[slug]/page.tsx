import { notFound } from 'next/navigation';
import { getPreviewService } from '@/features/marketplace/booking-preview-data';
import { getStudio } from '@/features/marketplace/catalogue';
import { StudioDetail } from '@/features/marketplace/studio-detail';

type Params = { params: Promise<{ slug: string }> };
type Props = Params & { searchParams: Promise<{ service?: string | string[] }> };
export async function generateMetadata({ params }: Params) {
  const studio = getStudio((await params).slug);
  return {
    title: { absolute: studio ? `${studio.name} · Salon Ahat` : 'Studio not found · Salon Ahat' },
  };
}
export default async function StudioPage({ params, searchParams }: Props) {
  const studio = getStudio((await params).slug);
  if (!studio) notFound();
  return (
    <StudioDetail
      studio={studio}
      initialService={getPreviewService(studio.services, (await searchParams).service)}
    />
  );
}
