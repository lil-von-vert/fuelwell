import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import Onboarding from './onboarding';
import { NativeOnboardingGate } from '@/components/native-gates';

export const metadata = { title: 'Set up your plan' };

export default async function Page() {
  if (process.env.NEXT_PUBLIC_NATIVE === '1') return <NativeOnboardingGate><Onboarding /></NativeOnboardingGate>;
  const u = await getCurrentUser();
  if (!u) redirect('/login');
  if (u.onboardingComplete) redirect('/dashboard');
  return <Onboarding />;
}
