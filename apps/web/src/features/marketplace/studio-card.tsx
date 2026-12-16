import { Heart } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import s from './cards.module.css';
import type { Studio } from './catalogue';

export type CardProps = { studio: Studio; saved: boolean; onSave: () => void };
export function StudioCard({ studio, saved, onSave }: CardProps) {
  const { name, area, startingPrice } = studio;
  return (
    <article className={s.card}>
      <Link href={`/studios/${studio.slug}`} className={s.open}>
        <span className={`${s.photo} ahat-lift`}>
          <Image
            fill
            src={studio.image}
            alt=""
            sizes="(max-width: 599px) 92vw, (max-width: 1100px) 46vw, 24vw"
          />
        </span>
        <strong>{name}</strong>
        <span className={s.meta}>
          {area} · {studio.category}
          <b>From ${startingPrice}</b>
        </span>
      </Link>
      <button
        type="button"
        className={s.save}
        aria-label={`Save ${name}`}
        aria-pressed={saved}
        onClick={onSave}
      >
        <Heart size={19} />
      </button>
    </article>
  );
}
