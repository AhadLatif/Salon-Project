import { Card } from '@salon/ui';
import { CalendarDays, Clock3 } from 'lucide-react';
import Image from 'next/image';
import s from './booking-preview.module.css';
import type { Studio } from './catalogue';
import { formatPkr, marketplaceTimeLabel } from './marketplace-locale';

export function BookingPreviewSummary({
  studio,
  service,
  date,
  time,
}: {
  studio: Pick<Studio, 'name' | 'area' | 'city' | 'image' | 'menu'>;
  service: string;
  date: string | null;
  time: string | null;
}) {
  const selectedService = studio.menu.find((item) => item.name === service);
  return (
    <Card className={s.summary}>
      <div className={s.summaryBody}>
        <h2>Your visit</h2>
        <div className={s.summaryStudio}>
          <div className={s.summaryImage}>
            <Image src={studio.image} alt="" fill sizes="64px" />
          </div>
          <div>
            <strong>{studio.name}</strong>
            <span>{studio.area}, {studio.city}</span>
          </div>
        </div>
        <dl className={s.summaryDetails}>
          <div className={s.summaryService}>
            <dt>Service</dt>
            <dd>{service}</dd>
          </div>
          <div className={s.summaryWhen}>
            <dt>
              <CalendarDays size={15} aria-hidden="true" /> Date
            </dt>
            <dd>{date ?? 'Not selected'}</dd>
          </div>
          <div className={s.summaryWhen}>
            <dt>
              <Clock3 size={15} aria-hidden="true" /> Time
            </dt>
            <dd>{time ?? 'Not selected'}</dd>
            {time && <dd className={s.summaryTimezone}>{marketplaceTimeLabel}</dd>}
          </div>
        </dl>
        {selectedService && (
          <p className={s.summaryPrice}>
            Sample price: {formatPkr(selectedService.price)} · {selectedService.specialist}
          </p>
        )}
      </div>
    </Card>
  );
}
