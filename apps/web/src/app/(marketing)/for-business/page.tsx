import { Card } from '@salon/ui';
import { CalendarDays, Scissors, UsersRound } from 'lucide-react';
import type { Metadata } from 'next';
import { BusinessActions } from '../business-components';
import s from '../business.module.css';
import { WorkspacePreview } from './workspace-preview';

export const metadata: Metadata = {
  title: 'For Business',
  description: 'Manage appointments, services and clients for your salon in one workspace.',
};

const features = [
  { icon: CalendarDays, title: 'See your schedule', description: 'Manage appointments in one shared calendar.' },
  { icon: Scissors, title: 'Build your menu', description: 'Set service prices and appointment lengths.' },
  { icon: UsersRound, title: 'Keep your team in sync', description: 'Organize client details and staff access.' },
] as const;

const setup = ['Add your salon', 'Set up your service menu', 'Start using your calendar'] as const;

export default function ForBusinessPage() {
  return (
    <div className={s.page}>
      <section className={s.hero} aria-labelledby="business-title">
        <div className={s.heroCopy}>
          <p className={s.eyebrow}>The salon workspace</p>
          <h1 id="business-title">
            Run your salon.<br /> <span>Know what’s next.</span>
          </h1>
          <p className={s.intro}>Your appointments, services, and team in one place.</p>
          <BusinessActions />
          <p className={s.audience} id="types">For salons, barbershops, spas, and independent studios.</p>
        </div>
        <WorkspacePreview />
      </section>

      <section className={s.section} id="features" aria-labelledby="business-features">
        <h2 id="business-features">The everyday essentials</h2>
        <ul className={s.features}>
          {features.map(({ icon: Icon, title, description }) => (
            <li key={title}>
              <Card className={s.feature}>
                <span className={s.iconTile}><Icon size={20} aria-hidden="true" /></span>
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section className={s.setup} id="getting-started" aria-labelledby="business-setup">
        <h2 id="business-setup">Getting started</h2>
        <ol className={s.steps}>
          {setup.map((step, index) => (
            <li key={step}>
              <span aria-hidden="true">{index + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
