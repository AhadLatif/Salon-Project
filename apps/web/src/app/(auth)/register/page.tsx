import type { Metadata } from 'next';
import { RegisterForm } from '@/features/auth/register-form';

export const metadata: Metadata = {
  title: 'Register · Client Portal',
  description: 'Join Salon Platform to book appointments and discover top-rated studios.',
};

export default function RegisterPage() {
  return <RegisterForm initialPortal="client" />;
}
