import { redirect } from 'next/navigation';

// Password resets now use a 6-digit email code; older links land on the new flow.
export default function ResetPage() {
  redirect('/forgot-password');
}
