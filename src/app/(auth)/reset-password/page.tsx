import { redirect } from 'next/navigation';
import { NativeRedirect } from '@/components/native-gates';

// Password resets now use a 6-digit email code; older links land on the new flow.
export default function ResetPage() {
  if (process.env.NEXT_PUBLIC_NATIVE === '1') return <NativeRedirect to="/forgot-password" />;
  redirect('/forgot-password');
}
