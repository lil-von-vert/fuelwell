import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { AppShell } from '@/components/app-shell';
import { NativeAppGate } from '@/components/native-gates';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Phone app: screens are bundled files, so the sign-in check happens on the device via the API.
  if (process.env.NEXT_PUBLIC_NATIVE === '1') return <NativeAppGate>{children}</NativeAppGate>;
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  if (!user.onboardingComplete) redirect('/onboarding');
  const [unread, settings] = await Promise.all([
    db.notification.count({ where: { userId: user.id, readAt: null } }),
    db.userSettings.findUnique({ where: { userId: user.id } }),
  ]);
  return (
    <AppShell me={{ firstName: user.firstName, lastName: user.lastName, username: user.username, unread, browserNotifications: settings?.browserNotifications ?? false }}>
      {children}
    </AppShell>
  );
}
