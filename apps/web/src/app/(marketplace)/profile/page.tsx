'use client';

import { Badge, Button, cn } from '@salon/ui';
import {
  ArrowLeft,
  Bell,
  Building2,
  Calendar,
  ChevronRight,
  Heart,
  Lock,
  LogOut,
  MapPin,
  Settings,
  ShieldCheck,
  User,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useSession } from '@/features/auth/session';
import { ClientActivityPanel } from '@/features/marketplace/components/client-activity-panel';
import { ClientPasswordDialog } from '@/features/marketplace/components/client-password-dialog';

type ProfileTab = 'profile' | 'activity' | 'settings';

export default function MarketplaceProfilePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, status, logout } = useSession();
  const initialTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<ProfileTab>(
    initialTab === 'activity' || initialTab === 'settings' ? initialTab : 'profile',
  );
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);

  if (status === 'loading') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 space-y-6 animate-pulse">
        <div className="h-12 w-56 rounded-card bg-surface-faded" />
        <div className="h-64 rounded-card bg-surface-faded" />
      </div>
    );
  }

  if (status !== 'authenticated' || !user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-surface-faded text-primary">
          <User className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-bold text-primary">Sign in to view your profile</h1>
        <p className="text-xs text-muted-foreground">
          Manage your personal details, login security, and upcoming salon appointments.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Button asChild variant="outline" className="rounded-btn text-xs font-semibold h-10 px-5">
            <Link href="/">Back to Explore</Link>
          </Button>
          <Button asChild className="rounded-btn text-xs font-semibold h-10 px-6">
            <Link href="/login?redirect=/profile">Log in</Link>
          </Button>
        </div>
      </div>
    );
  }

  const nameParts = (user.fullName || '').trim().split(/\s+/);
  const firstName = user.firstName || nameParts[0] || 'Client';
  const lastName = user.lastName || nameParts.slice(1).join(' ') || '—';
  const initial = firstName.charAt(0).toUpperCase() || 'U';

  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Top Back Navigation & Profile Header (Matching Mobile-Profile.png) */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => router.push('/')}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-btn border border-border bg-surface text-primary hover:bg-surface-faded transition-colors cursor-pointer"
              aria-label="Back to marketplace"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-primary truncate">
                {user.fullName || firstName}
              </h1>
              <p className="text-xs text-muted-foreground">Personal profile</p>
            </div>
          </div>

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-base font-bold shadow-sm">
            {initial}
          </div>
        </div>

        {/* Mobile Section Switcher (< lg) */}
        <div className="flex lg:hidden gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={cn(
              'inline-flex items-center gap-2 rounded-pill px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer shrink-0',
              activeTab === 'profile'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-surface text-muted-foreground hover:text-primary',
            )}
          >
            <User className="h-3.5 w-3.5" />
            <span>Profile</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('activity')}
            className={cn(
              'inline-flex items-center gap-2 rounded-pill px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer shrink-0',
              activeTab === 'activity'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-surface text-muted-foreground hover:text-primary',
            )}
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>Activity</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={cn(
              'inline-flex items-center gap-2 rounded-pill px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer shrink-0',
              activeTab === 'settings'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-surface text-muted-foreground hover:text-primary',
            )}
          >
            <Settings className="h-3.5 w-3.5" />
            <span>Account settings</span>
          </button>
        </div>

        {/* Two-Column Layout on Desktop, Stacked on Mobile */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Navigation Card */}
          <aside className="lg:col-span-4 space-y-4">
            <nav
              aria-label="Account sections"
              className="rounded-card border border-border bg-surface p-3 shadow-sm space-y-1"
            >
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className={cn(
                  'flex w-full items-center justify-between rounded-md px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer',
                  activeTab === 'profile'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-primary hover:bg-surface-faded',
                )}
              >
                <span className="flex items-center gap-2.5">
                  <User className="h-4 w-4" />
                  <span>Profile</span>
                </span>
                <ChevronRight className="h-3.5 w-3.5 opacity-60" />
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('activity')}
                className={cn(
                  'flex w-full items-center justify-between rounded-md px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer',
                  activeTab === 'activity'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-primary hover:bg-surface-faded',
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Calendar className="h-4 w-4" />
                  <span>Activity &amp; bookings</span>
                </span>
                <ChevronRight className="h-3.5 w-3.5 opacity-60" />
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className={cn(
                  'flex w-full items-center justify-between rounded-md px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer',
                  activeTab === 'settings'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-primary hover:bg-surface-faded',
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Settings className="h-4 w-4" />
                  <span>Settings</span>
                </span>
                <ChevronRight className="h-3.5 w-3.5 opacity-60" />
              </button>

              <div className="my-2 border-t border-border/60" />

              {[
                { label: 'Favorites', icon: Heart },
                { label: 'Saved addresses', icon: MapPin },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    aria-disabled="true"
                    className="flex items-center justify-between rounded-md px-3.5 py-2.5 text-xs font-medium text-muted-foreground opacity-65 select-none"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </span>
                    <Badge variant="outline" className="text-3xs font-semibold">
                      Soon
                    </Badge>
                  </div>
                );
              })}
            </nav>

            {/* Portal & Session Actions (Matching Mobile-Profile.png) */}
            <div className="rounded-card border border-border bg-surface p-3 shadow-sm space-y-1">
              <Link
                href="/for-business"
                className="flex w-full items-center justify-between rounded-md px-3.5 py-2.5 text-xs font-semibold text-primary hover:bg-surface-faded transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Building2 className="h-4 w-4" />
                  <span>For businesses</span>
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              </Link>

              <button
                type="button"
                onClick={() => {
                  logout();
                  router.push('/');
                }}
                className="flex w-full items-center justify-between rounded-md px-3.5 py-2.5 text-xs font-semibold text-danger hover:bg-danger-subtle transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <LogOut className="h-4 w-4" />
                  <span>Log out</span>
                </span>
                <ChevronRight className="h-3.5 w-3.5 opacity-60" />
              </button>
            </div>
          </aside>

          {/* Right Detail Canvas */}
          <section className="lg:col-span-8 space-y-5">
            {activeTab === 'activity' ? (
              <ClientActivityPanel />
            ) : activeTab === 'profile' ? (
              <div className="rounded-card border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-6">
                <div className="flex flex-col items-center text-center pb-5 border-b border-border/60 space-y-2.5">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-primary-foreground text-xl font-bold shadow-sm">
                    {initial}
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-primary">{user.fullName || firstName}</h2>
                    <div className="mt-1 flex items-center justify-center gap-1.5 text-2xs text-muted-foreground">
                      <ShieldCheck className="h-3.5 w-3.5 text-success" />
                      <span>{user.emailVerified ? 'Verified account' : 'Active account'}</span>
                    </div>
                  </div>
                </div>

                {/* Personal Info Fields (Matching Mobile-Profile-2.png) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-1 rounded-input bg-surface-faded p-3.5 border border-border/60">
                    <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground block">
                      First name
                    </span>
                    <span className="font-semibold text-primary block">{firstName}</span>
                  </div>

                  <div className="space-y-1 rounded-input bg-surface-faded p-3.5 border border-border/60">
                    <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground block">
                      Last name
                    </span>
                    <span className="font-semibold text-primary block">{lastName}</span>
                  </div>

                  <div className="space-y-1 rounded-input bg-surface-faded p-3.5 border border-border/60">
                    <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground block">
                      Email
                    </span>
                    <span className="font-semibold text-primary block break-all">{user.email}</span>
                  </div>

                  <div className="space-y-1 rounded-input bg-surface-faded p-3.5 border border-border/60">
                    <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground block">
                      Phone number
                    </span>
                    <span className="font-semibold text-primary block">
                      {user.phone || 'Not provided'}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Login & Security Card (Matching Setting.png & Setting-2.png) */}
                <div className="rounded-card border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-input bg-surface-faded border border-border text-primary">
                      <Lock className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-primary">Login and security</h2>
                      <p className="text-xs text-muted-foreground">
                        Manage how you sign in and keep your account secure.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 pt-3 border-t border-border/60">
                    <div>
                      <p className="text-xs font-bold text-primary">Password</p>
                      <p className="text-2xs text-muted-foreground">••••••••••••</p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsPasswordDialogOpen(true)}
                      className="rounded-btn h-9 px-4 text-xs font-semibold cursor-pointer"
                    >
                      Update password
                    </Button>
                  </div>
                </div>

                {/* Notification Preferences (Honest Soon state) */}
                <div className="rounded-card border border-border bg-surface p-5 sm:p-6 shadow-sm flex items-center justify-between gap-4 opacity-75">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-input bg-surface-faded border border-border text-muted-foreground">
                      <Bell className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-primary">Notification preferences</h3>
                      <p className="text-xs text-muted-foreground">
                        Choose which appointment reminders and updates you receive.
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-3xs font-semibold shrink-0">
                    Soon
                  </Badge>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      <ClientPasswordDialog open={isPasswordDialogOpen} onOpenChange={setIsPasswordDialogOpen} />
    </div>
  );
}
