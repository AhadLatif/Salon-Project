import { Heart } from 'lucide-react';
import Link from 'next/link';
import s from './home.module.css';

export function SavedStudiosLink({ count, active = false }: { count: number; active?: boolean }) {
  return (
    <Link
      href="/saved"
      aria-label="Saved studios"
      aria-current={active ? 'page' : undefined}
      className={s.savedNav}
    >
      <Heart size={19} fill={count ? 'currentColor' : 'none'} aria-hidden="true" />
      <span className={s.savedNavLabel}>Saved</span>
      {count > 0 && (
        <span className={s.savedCount} aria-hidden="true">
          {count}
        </span>
      )}
    </Link>
  );
}
