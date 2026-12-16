import Link from 'next/link';
import s from './marketplace-content.module.css';
import { Wordmark } from './wordmark';

const groups = [
  {
    title: 'Explore',
    links: [
      { label: 'Find a studio', href: '/#studios' },
      { label: 'Browse treatments', href: '/#treatments' },
      { label: 'Testimonials', href: '/#testimonials' },
    ],
  },
  {
    title: 'Your account',
    links: [
      { label: 'Log in', href: '/auth/choose?mode=login' },
      { label: 'Sign up', href: '/auth/choose?mode=register' },
    ],
  },
  {
    title: 'For businesses',
    links: [
      { label: 'Salon Ahat for Business', href: '/for-business' },
      { label: 'Partner login', href: '/partner/login' },
      { label: 'Create a partner account', href: '/partner/register' },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className={s.footer}>
      <div className={s.footerInner}>
        <div className={s.footerTop}>
          <div className={s.footerBrand}>
            <Wordmark />
            <p>Find salons, barbers and wellness studios in one place.</p>
          </div>
          <nav className={s.footerNav} aria-label="Footer">
            {groups.map(({ title, links }) => (
              <div key={title}>
                <p className={s.footerGroupTitle}>{title}</p>
                <ul>
                  {links.map(({ href, label }) => (
                    <li key={href}>
                      <Link href={href}>{label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <p className={s.footerBottom}>&copy; Salon Ahat</p>
      </div>
    </footer>
  );
}
