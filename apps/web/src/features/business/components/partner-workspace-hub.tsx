'use client';

import { Button, Card } from '@salon/ui';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Compass,
  LogOut,
  Plus,
  Scissors,
  Users,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useSession } from '@/features/auth/session';

export function PartnerWorkspaceHub() {
  const { user, setPortal, logout } = useSession();
  const router = useRouter();

  const handleStartOnboarding = () => {
    setPortal('partner');
    router.push('/partner/onboarding');
  };

  const handleSwitchToClient = () => {
    setPortal('client');
    router.push('/');
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-gray-50">
      {/* Header */}
      <header className="flex h-16 items-center justify-between border-b border-border bg-surface px-6 md:px-12">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-input bg-primary text-primary-foreground shadow-sm">
            <Scissors className="h-4 w-4" strokeWidth={2.25} />
          </span>
          <span className="text-base font-bold tracking-tight text-primary">Salon Platform</span>
          <span className="rounded-pill bg-surface-faded border border-border px-2.5 py-0.5 text-2xs font-semibold text-primary uppercase tracking-wider">
            Partner Hub
          </span>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSwitchToClient}
            className="gap-1.5 rounded-btn text-xs text-muted-foreground hover:text-primary"
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Client Marketplace</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              logout();
              router.push('/partner/login');
            }}
            className="gap-1.5 rounded-btn text-xs"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
        <div className="w-full max-w-2xl space-y-8">
          <div className="text-center space-y-2">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-surface-faded border border-border text-primary shadow-sm">
              <Building2 className="h-7 w-7 text-primary" strokeWidth={1.75} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-primary">
              Welcome to Partner Workspace
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
              Signed in as <span className="font-semibold text-primary">{user?.email}</span>. Choose
              how you would like to proceed with your salon workspace.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Option 1: Create New Business */}
            <Card className="p-6 rounded-card border-2 border-primary/20 bg-surface shadow-sm space-y-4 flex flex-col justify-between hover:border-primary transition-colors">
              <div className="space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-input bg-primary text-primary-foreground shadow-sm">
                  <Plus className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-primary">Create New Salon Business</h2>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    Set up your salon profile, opening hours, starter services, and team
                    allocations.
                  </p>
                </div>
                <div className="space-y-1.5 pt-2 text-xs text-gray-600">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                    <span>Instant calendar & booking setup</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                    <span>Complete team & client CRM</span>
                  </div>
                </div>
              </div>

              <Button
                onClick={handleStartOnboarding}
                size="lg"
                className="w-full rounded-btn font-semibold gap-2 mt-4"
              >
                <span>Set up Salon Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Card>

            {/* Option 2: Join Existing Team */}
            <Card className="p-6 rounded-card border border-border bg-surface shadow-sm space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-input bg-surface-faded border border-border text-primary">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-primary">Join an Existing Team</h2>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    If your salon owner or manager already has a workspace, ask them to add your
                    email address to their staff roster.
                  </p>
                </div>
                <div className="rounded-input border border-border bg-surface-faded p-3 text-xs text-muted-foreground space-y-1">
                  <p className="font-semibold text-primary">Awaiting an invitation?</p>
                  <p>Once invited, your salon workspace will automatically link to this account.</p>
                </div>
              </div>

              <Button
                variant="outline"
                onClick={handleSwitchToClient}
                size="lg"
                className="w-full rounded-btn font-semibold gap-2 mt-4 text-xs"
              >
                <span>Browse Client Marketplace</span>
              </Button>
            </Card>
          </div>

          <div className="text-center pt-2">
            <button
              type="button"
              onClick={() => {
                logout();
                router.push('/login');
              }}
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary font-medium cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign in with a different account</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
