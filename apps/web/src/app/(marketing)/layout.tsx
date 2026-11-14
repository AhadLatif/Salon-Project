'use client';

import { Button } from '@salon/ui';
import { ArrowLeft, Building2, Scissors } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { useSession } from '@/features/auth/session';

export default function MarketingLayout({ children }: { children: ReactNode }) {
  const { partnerSession, setPortal } = useSession();
  const router = useRouter();

  const handlePartnerAuth = (path: string) => {
    setPortal('partner');
    router.push(path);
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-gray-50">
      {/* For Business Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Logo & Sub-brand */}
          <div className="flex items-center gap-4">
            <Link href="/for-business" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-input bg-primary text-primary-foreground shadow-sm">
                <Scissors className="h-4 w-4" strokeWidth={2.25} />
              </span>
              <span className="text-base font-bold tracking-tight text-primary">
                Salon Platform
              </span>
              <span className="rounded-pill bg-surface-faded border border-border px-2 py-0.5 text-2xs font-semibold text-primary uppercase tracking-wider">
                For Business
              </span>
            </Link>
          </div>

          {/* Nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
            <Link href="#features" className="hover:text-primary transition-colors">
              Features
            </Link>
            <Link href="#types" className="hover:text-primary transition-colors">
              Who it is for
            </Link>
            <Link href="#pricing" className="hover:text-primary transition-colors">
              Pricing
            </Link>
          </nav>

          {/* Action CTAs */}
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setPortal('client');
                router.push('/');
              }}
              className="gap-1.5 rounded-btn text-xs text-muted-foreground hover:text-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Client Marketplace</span>
            </Button>

            {partnerSession.status === 'authenticated' && partnerSession.user ? (
              <Button
                size="sm"
                onClick={() => handlePartnerAuth('/partner/dashboard')}
                className="gap-1.5 rounded-btn text-xs font-semibold"
              >
                <Building2 className="h-3.5 w-3.5" />
                <span>Go to Workspace</span>
              </Button>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handlePartnerAuth('/partner/login')}
                  className="rounded-btn text-xs font-medium"
                >
                  Partner Log in
                </Button>
                <Button
                  size="sm"
                  onClick={() => handlePartnerAuth('/partner/register')}
                  className="rounded-btn text-xs font-semibold"
                >
                  Get Started Free
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Body */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t border-border bg-surface py-12 text-xs text-muted-foreground">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-input bg-primary text-primary-foreground">
                <Scissors className="h-3 w-3" />
              </span>
              <span className="font-semibold text-primary">Salon Platform for Business</span>
            </div>

            <div className="flex items-center gap-6">
              <Link href="/" className="hover:text-primary">
                Client Booking Marketplace
              </Link>
              <Link href="/partner/login" className="hover:text-primary">
                Partner Login
              </Link>
              <Link href="/partner/register" className="hover:text-primary">
                Create Partner Account
              </Link>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-border pt-6">
            <p>© {new Date().getFullYear()} Salon Platform, Inc. All rights reserved.</p>
            <p className="text-muted-foreground">
              Engineered with precision for modern salons, barbershops, and spas.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
