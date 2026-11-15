import type { Metadata } from 'next';
import { RegisterForm } from '@/features/auth/register-form';

export const metadata: Metadata = {
  title: 'Partner Registration · Salon for Business',
  description: 'Create your salon partner account and start managing your workspace.',
};

export default function PartnerRegisterPage() {
  return <RegisterForm initialPortal="partner" />;
}
