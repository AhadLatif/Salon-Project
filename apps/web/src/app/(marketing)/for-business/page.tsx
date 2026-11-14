'use client';

import { Button, Card } from '@salon/ui';
import {
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  CreditCard,
  Globe,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from '@/features/auth/session';

const FEATURES = [
  {
    icon: Calendar,
    title: 'Smart Calendar & Scheduling',
    description:
      'Multi-staff calendar with day, week, and month views, real-time availability checks, and overlap protection.',
  },
  {
    icon: Bell,
    title: 'Automated Reminders',
    description:
      'Automated booking confirmations and client reminder notifications to prevent no-shows.',
  },
  {
    icon: Users,
    title: 'Client CRM & Styling Notes',
    description:
      'Build long-term client relationships with contact directories, formula notes, private preferences, and tags.',
  },
  {
    icon: CreditCard,
    title: 'POS & Cash Settlements',
    description:
      'Capture full or partial cash payments, issue cash refunds, and auto-complete appointments on settlement.',
  },
  {
    icon: ShieldCheck,
    title: 'Staff Roles & Permission Matrix',
    description:
      'Role-based branch access, custom staff rosters, working schedules, service allocations, and owner oversight.',
  },
  {
    icon: Globe,
    title: 'Consumer Marketplace Discovery',
    description: 'Public salon directory and online self-service booking for local clients.',
  },
];

const SALON_TYPES = [
  { name: 'Hair Salons & Color Bars', icon: '✂️' },
  { name: 'Barbershops & Grooming', icon: '💈' },
  { name: 'Nails & Manicure Lounges', icon: '💅' },
  { name: 'Aesthetic Spas & Medispa', icon: '✨' },
  { name: 'Massage & Body Wellness', icon: '💆' },
  { name: 'Lash & Brow Studios', icon: '👁️' },
];

export default function ForBusinessPage() {
  const { status, setPortal } = useSession();
  const router = useRouter();

  const handleStart = () => {
    setPortal('partner');
    if (status === 'authenticated') {
      router.push('/partner/dashboard');
    } else {
      router.push('/partner/register');
    }
  };

  return (
    <div className="space-y-16 pb-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-primary px-4 py-16 sm:px-6 sm:py-24 lg:px-8 text-primary-foreground">
        <div className="mx-auto max-w-5xl text-center space-y-6">
          <div className="inline-flex items-center gap-2 rounded-pill border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-medium backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-white" />
            <span>Salon Platform for Partners & Businesses</span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl lg:text-6xl max-w-4xl mx-auto leading-tight">
            Where salon craft meets effortless business operations.
          </h1>

          <p className="text-sm sm:text-base text-primary-foreground/85 max-w-2xl mx-auto leading-relaxed">
            The complete management solution for beauty, wellness, and aesthetic businesses. Manage
            your calendar, team, client records, and payments in one unified workspace.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              size="lg"
              onClick={handleStart}
              className="w-full sm:w-auto rounded-btn bg-white text-gray-900 hover:bg-gray-100 font-semibold px-8 gap-2 shadow-md"
            >
              <span>
                {status === 'authenticated' ? 'Open Partner Workspace' : 'Get Started Free'}
              </span>
              <ArrowRight className="h-4 w-4 text-gray-900" />
            </Button>

            <Button
              variant="outline"
              size="lg"
              asChild
              onClick={() => setPortal('partner')}
              className="w-full sm:w-auto rounded-btn border-white/30 text-white hover:bg-white/10 px-6"
            >
              <Link href="/partner/login">Log in to existing account</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Main Container */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-20">
        {/* Core Value Props Bento Grid */}
        <section id="features" className="space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-primary">
              Engineered for seamless salon management
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Everything required to run a high-performing salon workspace without software
              friction.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((feature) => (
              <Card
                key={feature.title}
                className="p-6 rounded-card border border-border bg-surface shadow-sm space-y-3 hover:shadow-md transition-shadow"
              >
                <div className="flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-input bg-surface-faded border border-border text-primary">
                    <feature.icon className="h-5 w-5" />
                  </div>
                </div>
                <h3 className="text-base font-bold text-primary">{feature.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {feature.description}
                </p>
              </Card>
            ))}
          </div>
        </section>

        {/* Who It Is For */}
        <section id="types" className="space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-primary">
              Built for every beauty & wellness discipline
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Tailored workflows whether you run an independent studio or a multi-chair salon.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {SALON_TYPES.map((type) => (
              <div
                key={type.name}
                className="flex flex-col items-center justify-center rounded-card border border-border bg-surface p-5 text-center shadow-sm space-y-2"
              >
                <span className="text-3xl">{type.icon}</span>
                <span className="text-xs font-semibold text-primary">{type.name}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing / Trust Section */}
        <section
          id="pricing"
          className="rounded-card border border-border bg-surface p-8 sm:p-12 shadow-sm"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
            <div className="space-y-4">
              <span className="inline-block rounded-pill bg-surface-faded border border-border px-3 py-1 text-xs font-semibold text-primary uppercase tracking-wider">
                Transparent & Simple
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-primary">
                No monthly subscription lock-in. Set up your salon in minutes.
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Experience full access to multi-staff calendars, client CRM, service catalogs, and
                POS tools with zero hidden fees or credit card requirements on registration.
              </p>
              <div className="space-y-2 pt-2">
                <div className="flex items-center gap-2 text-xs text-gray-700">
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                  <span>Unlimited staff accounts and branch locations</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-700">
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                  <span>Instant appointment confirmation & calendar synchronization</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-700">
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                  <span>Full client history, formula notes, and contact directory</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center rounded-card border border-border bg-surface-faded p-8 text-center space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                <Zap className="h-6 w-6" />
              </div>
              <div>
                <span className="text-3xl font-bold text-primary">Free Setup</span>
                <p className="text-xs text-muted-foreground mt-1">
                  Start taking bookings immediately
                </p>
              </div>
              <Button size="lg" onClick={handleStart} className="w-full rounded-btn font-semibold">
                {status === 'authenticated'
                  ? 'Open Partner Workspace'
                  : 'Create Free Partner Account'}
              </Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
