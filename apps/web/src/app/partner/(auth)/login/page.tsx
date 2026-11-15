import type { Metadata } from 'next';
import { LoginForm } from '@/features/auth/login-form';

export const metadata: Metadata = {
  title: 'Partner Login · Salon for Business',
  description: 'Log in to your salon workspace, calendar, and management tools.',
};

export default function PartnerLoginPage() {
  return <LoginForm initialPortal="partner" />;
}
