import Link from 'next/link';
import s from './home.module.css';
export function Wordmark({ href = '/', onClick }: { href?: string; onClick?: () => void }) {
  return (
    <Link className={s.brand} href={href} onClick={onClick}>
      <svg aria-hidden="true" width="27" height="27" viewBox="0 0 30 30" fill="currentColor">
        {[0, 60, 120, 180, 240, 300].map((angle) => (
          <ellipse
            key={angle}
            cx="15"
            cy="8"
            rx="4.4"
            ry="8"
            transform={`rotate(${angle} 15 15)`}
          />
        ))}
      </svg>
      Salon Ahat
    </Link>
  );
}
