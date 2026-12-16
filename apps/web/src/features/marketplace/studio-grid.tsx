import s from './cards.module.css';
import type { Studio } from './catalogue';
import { StudioCard } from './studio-card';

type Props = { studios: Studio[]; saved: string[]; onSave: (slug: string) => void };
export function StudioGrid({ studios, saved, onSave }: Props) {
  return (
    <div className={s.grid}>
      {studios.map((studio) => (
        <StudioCard
          key={studio.slug}
          studio={studio}
          saved={saved.includes(studio.slug)}
          onSave={() => onSave(studio.slug)}
        />
      ))}
    </div>
  );
}
