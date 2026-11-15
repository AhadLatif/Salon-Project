'use client';

import { Button } from '@salon/ui';
import { Building2, LogOut, MapPin, Scissors } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { useSession } from '@/features/auth/session';

export default function MarketplaceLayout({ children }: { children: ReactNode }) {
  const { user, status, logout } = useSession();
  const router = useRouter();

  const handleSwitchToPartner = () => {
    router.push('/for-business');
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-gray-50">
      {/* Client Marketplace Navigation Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Logo & Brand */}
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-input bg-primary text-primary-foreground shadow-sm">
                <Scissors className="h-4 w-4" strokeWidth={2.25} />
              </span>
              <span className="text-base font-bold tracking-tight text-primary">
                Salon Platform
              </span>
            </Link>

            <div className="hidden md:flex items-center gap-1.5 rounded-pill border border-border bg-surface-faded px-3 py-1 text-xs text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              <span>All Locations</span>
            </div>
          </div>

          {/* Center Nav Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-muted-foreground">
            <Link href="/" className="text-primary hover:text-primary transition-colors">
              Explore
            </Link>
            <Link href="/#categories" className="hover:text-primary transition-colors">
              Categories
            </Link>
            <Link href="/#featured" className="hover:text-primary transition-colors">
              Featured Studios
            </Link>
          </nav>

          {/* Right Portal Actions */}
          <div className="flex items-center gap-3">
            {/* For Business Switcher Button */}
            <Button
              variant="outline"
              size="sm"
              onClick={handleSwitchToPartner}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-btn text-xs font-medium"
            >
              <Building2 className="h-3.5 w-3.5 text-primary" />
              <span>For Business</span>
            </Button>

            {status === 'authenticated' && user ? (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 rounded-pill border border-border bg-surface-faded py-1 pl-1.5 pr-3 text-xs">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-2xs font-semibold text-primary-foreground">
                    {user.fullName?.charAt(0).toUpperCase() || 'U'}
                  </div>
                  <span className="max-w-[120px] truncate font-medium text-primary">
                    {user.fullName || user.email}
                  </span>
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    logout();
                    router.push('/login');
                  }}
                  className="rounded-btn p-2 text-muted-foreground hover:text-primary"
                  aria-label="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => router.push('/auth/choose?mode=login')}
                  className="rounded-btn text-xs"
                >
                  Log in
                </Button>
                <Button
                  size="sm"
                  onClick={() => router.push('/auth/choose?mode=register')}
                  className="rounded-btn text-xs font-semibold"
                >
                  Sign up
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Page Content */}
      <main className="flex-1">{children}</main>

      {/* Client Marketplace Footer */}
      <footer className="border-t border-border bg-surface py-10 text-xs text-muted-foreground">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-input bg-primary text-primary-foreground">
                <Scissors className="h-3 w-3" />
              </span>
              <span className="font-semibold text-primary">Salon Platform Marketplace</span>
            </div>
            <div className="flex items-center gap-6">
              <Link href="/for-business" className="font-medium text-primary hover:underline">
                Salon Platform for Business
              </Link>
              <span>Privacy & Terms</span>
              <span>Support</span>
            </div>
            <p>© {new Date().getFullYear()} Salon Platform, Inc. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
