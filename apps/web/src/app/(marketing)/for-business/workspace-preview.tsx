import { Card } from '@salon/ui';
import { CalendarDays } from 'lucide-react';
import Image from 'next/image';
import s from '../business.module.css';

const examples = [
  { time: '10:00', label: '10:00 AM', service: 'Haircut & blow-dry' },
  { time: '11:30', label: '11:30 AM', service: 'Bridal consultation' },
] as const;

export function WorkspacePreview() {
  return (
    <figure className={s.heroVisual} aria-label="Sample salon calendar">
      <Image
        src="/salon-auth-hero.jpg"
        alt=""
        fill
        sizes="(min-width: 900px) 45vw, 92vw"
        preload
      />
      <Card className={s.previewCard}>
        <div className={s.previewHead}>
          <span className={s.iconTile}><CalendarDays size={19} aria-hidden="true" /></span>
          <div>
            <p className={s.previewKicker}>Sample calendar</p>
            <strong>A day at the salon</strong>
          </div>
        </div>
        <ul className={s.previewRows}>
          {examples.map(({ time, label, service }) => (
            <li key={time}><time dateTime={time}>{label}</time><strong>{service}</strong></li>
          ))}
        </ul>
      </Card>
    </figure>
  );
}
