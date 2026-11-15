import type { Metadata } from 'next';
import { LoginForm } from '@/features/auth/login-form';

export const metadata: Metadata = {
  title: 'Log in · Client Portal',
  description: 'Sign in to book hair, beauty, and wellness appointments.',
};

export default function LoginPage() {
  return <LoginForm initialPortal="client" />;
}
