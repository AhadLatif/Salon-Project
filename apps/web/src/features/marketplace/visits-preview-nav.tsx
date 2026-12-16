import Link from 'next/link';
import s from './book-again.module.css';

export function VisitsPreviewNav({ current }: { current: 'saved' | 'my-bookings' | 'book-again' }) {
  return (
    <nav className={s.nav} aria-label="Saved and visits">
      <Link href="/my-bookings" aria-current={current === 'my-bookings' ? 'page' : undefined}>
        My bookings
      </Link>
      <Link href="/saved" aria-current={current === 'saved' ? 'page' : undefined}>
        Saved studios
      </Link>
      <Link href="/book-again" aria-current={current === 'book-again' ? 'page' : undefined}>
        Book again
      </Link>
    </nav>
  );
}
