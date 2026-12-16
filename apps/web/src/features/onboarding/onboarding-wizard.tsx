'use client';

import { useSearchParams } from 'next/navigation';
import { useSession } from '@/features/auth/session';
import { StepBusinessCategories } from './components/step-business-categories';
import { StepBusinessName } from './components/step-business-name';
import { StepLaunchSummary } from './components/step-launch-summary';
import { StepLocationSimple } from './components/step-location-simple';
import { StepTeamSize } from './components/step-team-size';
import { type StepItem, StepperHeader } from './components/stepper-header';
import { ONBOARDING_DRAFT_PREFIX } from './draft-storage';
import {
  DEFAULT_OPENING_HOURS,
  FRESHA_BUSINESS_CATEGORIES,
  type OnboardingBranchData,
  type OnboardingBusinessData,
  type OnboardingFormData,
  type OnboardingLaunchCheckpoint,
} from './types';
import { useOnboardingDraft } from './use-onboarding-draft';

const STEPS: StepItem[] = [
  {
    title: 'Business Name',
    shortTitle: 'Name',
    description: 'What is your business name?',
  },
  {
    title: 'Categories',
    shortTitle: 'Categories',
    description: 'Select categories that best describe your business',
  },
  {
    title: 'Location',
    shortTitle: 'Location',
    description: 'Where is your business located?',
  },
  {
    title: 'Team Size',
    shortTitle: 'Team',
    description: 'How many people work at your business?',
  },
  {
    title: 'Launch',
    shortTitle: 'Launch',
    description: 'Review and open your active salon workspace',
  },
];

export function OnboardingWizard() {
  const { partnerSession } = useSession();
  const flow = useSearchParams().get('mode') === 'new' ? 'additional' : 'first';
  if (!partnerSession.user) return null;
  const storageKey = `${ONBOARDING_DRAFT_PREFIX}${partnerSession.user.id}:${flow}`;
  return (
    <OnboardingSteps
      key={storageKey}
      storageKey={storageKey}
      effectiveEmail={partnerSession.user.email}
    />
  );
}

function OnboardingSteps({
  storageKey,
  effectiveEmail,
}: {
  storageKey: string;
  effectiveEmail: string;
}) {
  const initialFormData: OnboardingFormData = {
    business: {
      name: '',
      slug: '',
      category: 'hair_salon',
      additionalCategories: [],
      phoneNumber: '+15551234567',
      email: effectiveEmail,
      description: null,
    },
    branch: {
      name: '',
      addressLine1: '',
      addressLine2: null,
      city: '',
      state: null,
      postalCode: null,
      countryCode: 'US',
      timezone: 'America/New_York',
      currency: 'USD',
      phoneNumber: '+15551234567',
      email: effectiveEmail,
      openingHours: DEFAULT_OPENING_HOURS,
    },
    services: [],
    teamSize: 'solo',
  };

  const { currentStep, setCurrentStep, formData, setFormData, isHydrated, clearDraft } =
    useOnboardingDraft(storageKey, initialFormData);

  function updateBusiness(patch: Partial<OnboardingBusinessData>) {
    setFormData((prev) => ({ ...prev, business: { ...prev.business, ...patch } }));
  }

  function updateBranch(patch: Partial<OnboardingBranchData>) {
    setFormData((prev) => ({ ...prev, branch: { ...prev.branch, ...patch } }));
  }

  function handleUpdateCheckpoint(checkpoint: OnboardingLaunchCheckpoint) {
    setFormData((prev) => ({
      ...prev,
      checkpoint,
    }));
  }

  // Step 1: Save Business Name & Basic Contact
  function handleBusinessName(data: Partial<OnboardingBusinessData>) {
    const resolvedEmail = data.email || effectiveEmail || 'partner@salon.com';
    const resolvedPhone = data.phoneNumber || '+15551234567';

    setFormData((prev) => ({
      ...prev,
      business: {
        ...prev.business,
        ...data,
        email: resolvedEmail,
        phoneNumber: resolvedPhone,
      },
      branch: {
        ...prev.branch,
        name: prev.branch.name || `${data.name} (Main)`,
        email: resolvedEmail,
        phoneNumber: resolvedPhone,
      },
    }));
    setCurrentStep(2);
  }

  // Step 2: Save Categories
  function handleCategories(primary: string, additionals: string[]) {
    const catDef = FRESHA_BUSINESS_CATEGORIES.find((c) => c.id === primary);
    const starterService = {
      name: catDef?.defaultServiceName || 'Standard Service',
      categoryName: catDef?.label || 'General Services',
      durationMinutes: 45,
      price: '50.00',
    };

    setFormData((prev) => ({
      ...prev,
      business: {
        ...prev.business,
        category: primary,
        additionalCategories: additionals,
      },
      services: [starterService],
    }));
    setCurrentStep(3);
  }

  // Step 3: Save Location & Address
  function handleLocation(data: OnboardingBranchData) {
    setFormData((prev) => ({
      ...prev,
      branch: data,
    }));
    setCurrentStep(4);
  }

  // Step 4: Save Team Size
  function handleTeamSize(teamSize: 'solo' | 'small' | 'medium' | 'large') {
    setFormData((prev) => ({
      ...prev,
      teamSize,
    }));
    setCurrentStep(5);
  }

  // Step 4 (Alternative): Skip Team Size (defaults to Solo)
  function handleSkipTeam() {
    setFormData((prev) => ({
      ...prev,
      teamSize: 'solo',
    }));
    setCurrentStep(5);
  }

  if (!isHydrated) {
    return (
      <div
        role="status"
        aria-label="Loading your progress"
        className="flex min-h-[60vh] items-center justify-center bg-surface"
      >
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-gray-200 border-t-primary" />
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col min-h-full">
      {/* 1. Edge-to-edge Stepper Header (spanning full 100% viewport width) */}
      <div className="w-full bg-surface">
        <StepperHeader currentStep={currentStep} totalSteps={STEPS.length} steps={STEPS} />
      </div>

      {/* 2. Centered Content Canvas */}
      <div className="w-full max-w-3xl mx-auto px-6 py-8 sm:py-12">
        <div key={currentStep} className="animate-step-enter">
          {currentStep === 1 && (
            <StepBusinessName
              data={formData.business}
              onDraftChange={updateBusiness}
              defaultEmail={effectiveEmail}
              onNext={handleBusinessName}
            />
          )}

          {currentStep === 2 && (
            <StepBusinessCategories
              primary={formData.business.category}
              additionals={formData.business.additionalCategories}
              onDraftChange={(category, additionalCategories) =>
                updateBusiness({ category, additionalCategories })
              }
              onBack={() => setCurrentStep(1)}
              onNext={handleCategories}
            />
          )}

          {currentStep === 3 && (
            <StepLocationSimple
              data={formData.branch}
              onDraftChange={updateBranch}
              defaultSalonName={formData.business.name}
              onBack={() => setCurrentStep(2)}
              onNext={handleLocation}
            />
          )}

          {currentStep === 4 && (
            <StepTeamSize
              selected={formData.teamSize}
              onSelect={(teamSize) => setFormData((prev) => ({ ...prev, teamSize }))}
              onBack={() => setCurrentStep(3)}
              onSkip={handleSkipTeam}
              onNext={handleTeamSize}
            />
          )}

          {currentStep === 5 && (
            <StepLaunchSummary
              formData={formData}
              onBack={() => setCurrentStep(4)}
              onEditLocation={() => setCurrentStep(3)}
              onUpdateCheckpoint={handleUpdateCheckpoint}
              onComplete={clearDraft}
            />
          )}
        </div>
      </div>
    </div>
  );
}
