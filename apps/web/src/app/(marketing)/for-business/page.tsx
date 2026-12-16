import { Card } from '@salon/ui';
import {
  CalendarDays,
  ClipboardList,
  Droplets,
  Flower2,
  Hand,
  MapPin,
  Scissors,
  Sparkles,
  UsersRound,
} from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import s from '../business.module.css';
import { BusinessActions, BusinessSectionHeading } from '../business-components';

export const metadata: Metadata = {
  title: 'For Business',
  description:
    'Manage the calendar, team and services for your salon, barbershop or wellness studio.',
};

const features = [
  {
    icon: CalendarDays,
    title: 'See the day at a glance',
    description:
      'View appointments by day, week or month and keep the team’s schedule in one calendar.',
  },
  {
    icon: ClipboardList,
    title: 'Organize your services',
    description:
      'Set up your service menu, durations and starting prices so staff can find the right treatment quickly.',
  },
  {
    icon: UsersRound,
    title: 'Keep client details together',
    description: 'Manage your client directory and look up appointment details when you need them.',
  },
  {
    icon: MapPin,
    title: 'Set up locations and roles',
    description:
      'Manage branches, assign staff and give each role access to the parts of the workspace it needs.',
  },
];

const audiences = [
  { icon: Scissors, label: 'Hair salons' },
  { icon: Hand, label: 'Nail studios' },
  { icon: Sparkles, label: 'Beauty studios' },
  { icon: Droplets, label: 'Spas' },
  { icon: Flower2, label: 'Wellness studios' },
  { icon: UsersRound, label: 'Barbershops' },
];

const setup = [
  {
    title: 'Create your workspace',
    description: 'Add your business name, first location and opening hours.',
  },
  {
    title: 'Add services and staff',
    description: 'Build your menu and give your team the access they need.',
  },
  {
    title: 'Manage appointments',
    description: 'Review the calendar and add appointments from the workspace.',
  },
];

function BusinessFeatureCard({ icon: Icon, title, description }: (typeof features)[number]) {
  return (
    <Card className={s.feature}>
      <span className={s.iconTile}>
        <Icon size={20} aria-hidden="true" />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
    </Card>
  );
}

export default function ForBusinessPage() {
  return (
    <div className={s.page}>
      <section className={s.hero} aria-labelledby="business-title">
        <div className={s.heroCopy}>
          <p className={s.eyebrow}>Salon Ahat for business</p>
          <h1 id="business-title">Run your salon from one workspace.</h1>
          <p>
            See the day’s appointments, keep your service menu current, and give your team one place
            to work.
          </p>
          <BusinessActions />
        </div>
        <div className={s.heroImage}>
          <Image
            src="/salon-auth-hero.jpg"
            alt=""
            fill
            sizes="(min-width: 900px) 48vw, 92vw"
            priority
          />
          <span className={s.heroTag}>Calendar · Services · Team</span>
        </div>
      </section>

      <section className={s.section} id="features" aria-labelledby="business-features">
        <BusinessSectionHeading
          id="business-features"
          label="The workspace"
          title="Tools for the way you work"
        >
          From the first appointment to the last, keep everyday work easy to find.
        </BusinessSectionHeading>
        <div className={s.features}>
          {features.map((feature) => (
            <BusinessFeatureCard key={feature.title} {...feature} />
          ))}
        </div>
      </section>

      <section className={s.section} id="types" aria-labelledby="business-audience">
        <BusinessSectionHeading
          id="business-audience"
          label="Who it’s for"
          title="For independent studios and growing teams"
        >
          Start with your own chair or set up a workspace for your whole team.
        </BusinessSectionHeading>
        <ul className={s.audiences}>
          {audiences.map(({ icon: Icon, label }) => (
            <li key={label}>
              <Icon size={20} aria-hidden="true" />
              <span>{label}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={s.section} id="getting-started" aria-labelledby="business-setup">
        <BusinessSectionHeading
          id="business-setup"
          label="Getting started"
          title="From setup to your first appointment"
        >
          Start with one location and add more as the business grows.
        </BusinessSectionHeading>
        <ol className={s.steps}>
          {setup.map(({ title, description }, index) => (
            <li key={title}>
              <span className={s.iconTile} aria-hidden="true">
                {index + 1}
              </span>
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={s.next} aria-labelledby="business-next">
        <div>
          <p className={s.eyebrow}>Ready when you are</p>
          <h2 id="business-next">Set up your first salon.</h2>
          <p>
            Or <Link href="/#studios">see how customers browse studios</Link> in the marketplace
            preview.
          </p>
        </div>
        <BusinessActions showLogin={false} />
      </section>
    </div>
  );
}
