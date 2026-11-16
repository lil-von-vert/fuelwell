import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { AppShell } from '@/components/app-shell';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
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
