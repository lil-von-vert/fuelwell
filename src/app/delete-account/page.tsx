import Link from 'next/link';
import { ContactLine, LegalShell, S } from '@/components/legal';

export const metadata = { title: 'Delete your FuelWell account' };

// Public page (no sign-in needed). App stores ask for a web link where people can delete their
// account without the app installed.
export default function DeleteAccount() {
  return (
    <LegalShell title="Delete your FuelWell account" intro={<p>You can delete your FuelWell account and all of its data at any time. It’s free and can’t be undone.</p>}>
      <S title="In the app or on the website">
        <ul>
          <li><Link href="/login?next=/settings">Sign in</Link> (in the app or at this website).</li>
          <li>Open <b>Settings → Data &amp; privacy → Delete account</b>.</li>
          <li>Enter your password, type DELETE and confirm.</li>
        </ul>
      </S>
      <S title="Can’t sign in?">
        <p>Send a <Link href="/support">support message</Link>, choose “Privacy request” and write “Delete my account” with the email you signed up with. We check that the request comes from you, then delete the account and tell you by email.</p>
      </S>
      <S title="What gets deleted">
        <p><b>Everything in your account</b>: profile, food and drink logs, workouts, weight, plans, journal entries, settings and reports you sent. It’s removed from our database straight away; host backups roll off within their normal retention period. We don’t keep any of it afterwards.</p>
      </S>
      <S title="Questions">
        <p><ContactLine /></p>
      </S>
    </LegalShell>
  );
}
