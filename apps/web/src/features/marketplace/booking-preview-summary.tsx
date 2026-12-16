import { Card } from '@salon/ui';
import Image from 'next/image';
import s from './booking-preview.module.css';
import type { Studio } from './catalogue';

export function BookingPreviewSummary({
  studio,
  service,
  date,
  time,
}: {
  studio: Pick<Studio, 'name' | 'area' | 'image' | 'startingPrice'>;
  service: string;
  date: string | null;
  time: string | null;
}) {
  return (
    <Card className={s.summary}>
      <div className={s.summaryImage}>
        <Image src={studio.image} alt="" fill sizes="(max-width: 760px) 90vw, 350px" />
      </div>
      <div className={s.summaryBody}>
        <h2>Your visit</h2>
        <dl>
          <div>
            <dt>Studio</dt>
            <dd>
              {studio.name}, {studio.area}
            </dd>
          </div>
          <div>
            <dt>Service</dt>
            <dd>{service}</dd>
          </div>
          <div>
            <dt>Date</dt>
            <dd>{date ?? 'Not selected'}</dd>
          </div>
          <div>
            <dt>Time</dt>
            <dd>{time ? `${time} · New York time` : 'Not selected'}</dd>
          </div>
        </dl>
        <p>
          Studio prices start at ${studio.startingPrice}. Exact service pricing isn’t available in
          this preview.
        </p>
      </div>
    </Card>
  );
}
