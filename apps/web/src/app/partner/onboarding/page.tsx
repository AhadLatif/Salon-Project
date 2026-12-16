import type { Metadata } from 'next';
import { OnboardingWizard } from '@/features/onboarding/onboarding-wizard';

export const metadata: Metadata = {
  title: 'Set up your salon workspace',
  description:
    'Create your salon business workspace, location, operating hours, and service catalog.',
};

export default function OnboardingPage() {
  return <OnboardingWizard />;
}
