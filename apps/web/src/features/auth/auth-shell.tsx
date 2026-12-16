import { ArrowLeft } from 'lucide-react';
import { getImageProps } from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Wordmark } from '@/features/marketplace/wordmark';
import s from './auth-surface.module.css';

export type AuthPortal = 'partner' | 'client';
export type AuthMode = 'login' | 'register';

const transparentPixel =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

export function AuthHeader({
  href = '/',
  label = 'Marketplace',
}: {
  href?: string;
  label?: string;
}) {
  return (
    <header className={s.header}>
      <Wordmark />
      <Link className={s.backLink} href={href}>
        <ArrowLeft size={16} aria-hidden="true" />
        {label}
      </Link>
    </header>
  );
}

export function AuthShell({
  portal,
  mode,
  children,
}: {
  portal: AuthPortal;
  mode: AuthMode;
  children: ReactNode;
}) {
  const business = portal === 'partner';
  const dimensions = business ? { width: 896, height: 1200 } : { width: 1774, height: 887 };
  const {
    props: { srcSet, sizes },
  } = getImageProps({
    ...dimensions,
    src: business ? '/salon-auth-hero.jpg' : '/salon-beauty.webp',
    alt: '',
    sizes: '(min-width: 1240px) 592px, calc(50vw - 28px)',
  });

  return (
    <div className={s.shell}>
      <AuthHeader href={`/auth/choose?mode=${mode}`} label="Account options" />
      <div className={s.split}>
        <div className={s.formPanel}>
          <div className={s.formContent}>
            <p className={s.eyebrow}>{business ? 'Salon workspace' : 'Customer account'}</p>
            {children}
          </div>
        </div>
        <aside className={s.imagePanel} aria-label={business ? 'For businesses' : 'Marketplace'}>
          <picture>
            <source media="(min-width: 900px)" srcSet={srcSet} sizes={sizes} />
            <img
              {...dimensions}
              src={transparentPixel}
              alt=""
              loading="eager"
              fetchPriority="high"
              className={s.image}
            />
          </picture>
          <div className={s.imageCaption}>
            <p className={s.eyebrow}>{business ? 'For businesses' : 'Beauty & wellness'}</p>
            <h2>
              {business ? 'Make room for your craft.' : 'Find a space to feel like yourself.'}
            </h2>
            <p>
              {business
                ? 'Manage your services, team and appointments in one place.'
                : 'Explore salons, treatments and wellness studios with Salon Ahat.'}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

const registrationSteps = [
  { key: 'email', label: 'Email' },
  { key: 'otp', label: 'Verification' },
  { key: 'details', label: 'Profile' },
] as const;

export function AuthStepProgress({ step }: { step: (typeof registrationSteps)[number]['key'] }) {
  const current = registrationSteps.findIndex(({ key }) => key === step);

  return (
    <ol className={s.steps} aria-label="Sign-up progress">
      {registrationSteps.map(({ key, label }, index) => (
        <li
          key={key}
          aria-current={index === current ? 'step' : undefined}
          data-complete={index < current}
        >
          <span>{index + 1}</span> {label}
        </li>
      ))}
    </ol>
  );
}
