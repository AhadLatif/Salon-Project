import { CalendarDays } from 'lucide-react';
import Link from 'next/link';
import s from './home.module.css';

export function CustomerActivityLink({ current = false }: { current?: boolean }) {
  return (
    <Link href="/my-bookings" aria-current={current ? 'page' : undefined} className={s.activityNav}>
      <CalendarDays size={19} aria-hidden="true" />
      <span>My Activity</span>
    </Link>
  );
}
