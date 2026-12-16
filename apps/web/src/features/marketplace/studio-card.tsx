import { Heart } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import s from './cards.module.css';
import type { Studio } from './catalogue';
import { formatPkr } from './marketplace-locale';

export type CardProps = { studio: Studio; saved: boolean; fromSaved?: boolean; onSave: () => void };
export function StudioCard({ studio, saved, onSave, fromSaved = false }: CardProps) {
  const { name, area, startingPrice } = studio;
  return (
    <article className={s.card}>
      <Link href={`/studios/${studio.slug}${fromSaved ? '?from=saved' : ''}`} className={s.open}>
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
          {area}, {studio.city} · {studio.category}
          <b>From {formatPkr(startingPrice)}</b>
        </span>
      </Link>
      <button
        type="button"
        className={s.save}
        aria-label={`${saved ? 'Unsave' : 'Save'} ${name}`}
        aria-pressed={saved}
        onClick={onSave}
      >
        <Heart size={19} />
      </button>
    </article>
  );
}
