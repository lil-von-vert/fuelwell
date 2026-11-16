import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import Onboarding from './onboarding';

export const metadata = { title: 'Set up your plan' };

export default async function Page() {
  const u = await getCurrentUser();
  if (!u) redirect('/login');
  if (u.onboardingComplete) redirect('/dashboard');
  return <Onboarding />;
}
