'use client';

import { Button } from '@salon/ui';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  RefreshCw,
  Rocket,
  Users,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { useSession } from '@/features/auth/session';
import { PAKISTAN_BRANCH_DEFAULTS } from '@/features/branches/location-defaults';
import { useActiveBusiness } from '@/features/business/context';
import {
  type CompleteOnboardingResult,
  completeBusinessOnboarding,
  OnboardingApiError,
} from '../api';
import {
  FRESHA_BUSINESS_CATEGORIES,
  type OnboardingFormData,
  type OnboardingLaunchCheckpoint,
} from '../types';

interface StepLaunchSummaryProps {
  formData: OnboardingFormData;
  onBack: () => void;
  onEditLocation?: () => void;
  onUpdateCheckpoint?: (checkpoint: OnboardingLaunchCheckpoint) => void;
  onComplete?: () => void;
}

export function StepLaunchSummary({
  formData,
  onBack,
  onEditLocation,
  onUpdateCheckpoint,
  onComplete,
}: StepLaunchSummaryProps) {
  const router = useRouter();
  const { refetchBusinesses, setActiveBusiness } = useActiveBusiness();
  const { partnerSession, clientSession } = useSession();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [partialResult, setPartialResult] = useState<CompleteOnboardingResult | null>(null);

  const primaryCatDef = FRESHA_BUSINESS_CATEGORIES.find((c) => c.id === formData.business.category);
  const primaryCatLabel = primaryCatDef?.label || 'Hair salon';

  const additionalLabels = (formData.business.additionalCategories || [])
    .map((id) => FRESHA_BUSINESS_CATEGORIES.find((c) => c.id === id)?.label)
    .filter(Boolean);

  const teamLabel =
    formData.teamSize === 'solo'
      ? 'Solo operator (Just me)'
      : formData.teamSize === 'small'
        ? 'Small team (2 – 5 team members)'
        : 'Growing team (6+ members)';

  const hasMissingAddress = !formData.branch.addressLine1?.trim() || !formData.branch.city?.trim();

  async function finalizeLaunch(business: CompleteOnboardingResult['business']) {
    onComplete?.();
    setActiveBusiness(business);
    await refetchBusinesses();
    toast.success('Salon workspace setup complete!');
    router.push('/partner/dashboard');
    router.refresh();
  }

  async function handleLaunchWorkspace() {
    setError(null);

    if (hasMissingAddress) {
      setError('Please enter your street address and city on the Location step before launching.');
      return;
    }

    setIsSubmitting(true);

    try {
      const servicesToSave =
        formData.services.length > 0
          ? formData.services
          : [
              {
                name: primaryCatDef?.defaultServiceName || 'Standard Service',
                categoryName: primaryCatLabel,
                durationMinutes: 45,
                price: '50.00',
              },
            ];

      const userEmail = partnerSession.user?.email || clientSession.user?.email;

      const result = await completeBusinessOnboarding(
        {
          ...formData,
          checkpoint: partialResult?.checkpoint ?? formData.checkpoint,
          services: servicesToSave,
        },
        userEmail,
        (cp) => {
          onUpdateCheckpoint?.(cp);
        },
      );

      if (result.failedServices.length > 0) {
        setPartialResult(result);
        setIsSubmitting(false);
        return;
      }

      await finalizeLaunch(result.business);
    } catch (err) {
      if (err instanceof OnboardingApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to setup salon workspace. Please check the details and try again.');
      }
      setIsSubmitting(false);
    }
  }

  return (
    <div className="w-full space-y-7">
      {/* Step Header */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Ready to launch
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
          Welcome to Salon Platform
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-muted-foreground leading-relaxed max-w-xl">
          Your salon profile is ready. Launch your workspace to start taking bookings and managing
          clients.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-card border border-danger/30 bg-danger-subtle p-4 text-xs font-medium text-danger animate-step-enter"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
            <span>{error}</span>
          </div>
          {hasMissingAddress && onEditLocation && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onEditLocation}
              className="rounded-btn text-xs shrink-0"
            >
              Complete Location
            </Button>
          )}
        </div>
      )}

      {/* Partial Starter Service Failure Recovery Card (`FE-17`) */}
      {partialResult && partialResult.failedServices.length > 0 && (
        <div
          role="alert"
          className="rounded-card border border-border bg-surface p-5 space-y-4 shadow-sm"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-danger-subtle text-danger">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-primary">
                Workspace created — starter service setup incomplete
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Your business (
                <span className="font-semibold text-primary">{partialResult.business.name}</span>)
                and main location are ready, but {partialResult.failedServices.length} starter
                service(s) could not be saved:{' '}
                {partialResult.failedServices.map((f) => `${f.name} (${f.error})`).join('; ')}.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
            <Button
              type="button"
              size="sm"
              disabled={isSubmitting}
              onClick={() => void handleLaunchWorkspace()}
              className="w-full sm:w-auto gap-1.5 rounded-btn"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry failed services</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => void finalizeLaunch(partialResult.business)}
              className="w-full sm:w-auto rounded-btn"
            >
              Continue to workspace anyway
            </Button>
          </div>
        </div>
      )}

      {/* Summary Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {/* Card 1: Business Profile */}
        <div className="flex flex-col justify-between p-5 rounded-card border border-border bg-surface shadow-sm space-y-4 transition-[border-color,box-shadow] duration-150 ease-out hover:border-gray-400">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-primary">
              <span className="flex h-8 w-8 items-center justify-center rounded-input bg-gray-100">
                <Building2 className="h-4 w-4 text-primary" />
              </span>
              <span className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                Salon Profile
              </span>
            </div>

            <div>
              <h3 className="text-base font-bold text-primary tracking-tight">
                {formData.business.name}
              </h3>
              <p className="mt-0.5 font-mono text-xs text-muted-foreground truncate">
                salon.com/{formData.business.slug}
              </p>
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-2xs text-muted-foreground">Categories:</span>
            <div className="flex flex-wrap gap-1 pt-0.5">
              <span className="rounded-pill bg-primary text-primary-foreground px-2 py-0.5 text-2xs font-semibold">
                {primaryCatLabel}
              </span>
              {additionalLabels.map((lbl) => (
                <span
                  key={lbl}
                  className="rounded-pill bg-gray-100 text-primary px-2 py-0.5 text-2xs font-medium"
                >
                  {lbl}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Card 2: Location & Locale */}
        <div className="flex flex-col justify-between p-5 rounded-card border border-border bg-surface shadow-sm space-y-4 transition-[border-color,box-shadow] duration-150 ease-out hover:border-gray-400">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-primary">
              <span className="flex h-8 w-8 items-center justify-center rounded-input bg-gray-100">
                <MapPin className="h-4 w-4 text-primary" />
              </span>
              <span className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                Location & Locale
              </span>
            </div>

            <div>
              <h3 className="text-sm font-bold text-primary">
                {formData.branch.addressLine1 || 'Address required'}
              </h3>
              {formData.branch.addressLine2 && (
                <p className="text-xs text-muted-foreground">{formData.branch.addressLine2}</p>
              )}
              <p className="text-xs text-muted-foreground mt-0.5">
                {formData.branch.city || 'City required'}
                {formData.branch.state ? `, ${formData.branch.state}` : ''}{' '}
                {formData.branch.postalCode || ''} (
                {formData.branch.countryCode || PAKISTAN_BRANCH_DEFAULTS.countryCode})
              </p>
              <p className="text-2xs text-muted-foreground mt-1">
                {formData.branch.timezone || PAKISTAN_BRANCH_DEFAULTS.timezone} ·{' '}
                {formData.branch.currency || PAKISTAN_BRANCH_DEFAULTS.currency}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span>Mon–Sat (9:00 AM – 7:00 PM)</span>
          </div>
        </div>

        {/* Card 3: Team Structure */}
        <div className="flex flex-col justify-between p-5 rounded-card border border-border bg-surface shadow-sm space-y-4 transition-[border-color,box-shadow] duration-150 ease-out hover:border-gray-400">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-primary">
              <span className="flex h-8 w-8 items-center justify-center rounded-input bg-gray-100">
                <Users className="h-4 w-4 text-primary" />
              </span>
              <span className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                Team Setup
              </span>
            </div>

            <div>
              <h3 className="text-sm font-bold text-primary">{teamLabel}</h3>
              <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                Before taking bookings, assign staff to a branch and treatments, then add their
                working hours in Team.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-primary font-medium">
            <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
            <span>
              {formData.checkpoint?.business?.id
                ? 'Business checkpoint saved'
                : 'Staff setup after launch'}
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Actions */}
      <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={isSubmitting}
          onClick={onBack}
          className="w-full sm:w-auto h-12 px-6 text-sm font-semibold gap-2 rounded-btn"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </Button>

        <Button
          type="button"
          size="lg"
          disabled={isSubmitting}
          onClick={handleLaunchWorkspace}
          className="w-full sm:w-auto h-12 px-8 text-sm font-semibold gap-2 rounded-btn shadow-sm"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Launching workspace...</span>
            </>
          ) : (
            <>
              <Rocket className="h-4 w-4" />
              <span>
                {formData.checkpoint?.business?.id
                  ? 'Resume Workspace Launch'
                  : 'Launch Workspace & Open Dashboard'}
              </span>
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
