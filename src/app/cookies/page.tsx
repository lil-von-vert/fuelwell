import { ContactLine, LegalShell, S } from '@/components/legal';

export const metadata = { title: 'Cookie Policy' };

const ROWS = [
  { name: 'fw_session', purpose: 'Keeps you signed in. Holds a random session ID — no personal details.', length: 'Until you sign out or close the browser; 30 days if you chose “Keep me signed in”.' },
  { name: 'fw_fitbit_oauth', purpose: 'Protects the Fitbit connection step from tampering. Only set if you connect Fitbit.', length: '10 minutes' },
  { name: 'fw_age_gate', purpose: 'Set only if a birth date under 13 is entered at sign-up, so sign-up stays blocked on this device. Holds only the date sign-up becomes possible (the app also keeps it in local storage).', length: 'Until that date (at most 13 years)' },
  { name: 'fw_cookie_notice', purpose: 'Remembers that you’ve seen the cookie notice, so it doesn’t keep appearing.', length: '1 year' },
];

export default function Cookies() {
  return (
    <LegalShell title="Cookie Policy" intro={<p>Cookies are small files a website stores in your browser. FuelWell uses only a few <b className="text-ink">strictly necessary</b> cookies. We don’t use advertising, analytics or tracking cookies, and no third parties set cookies through FuelWell.</p>}>
      <S title="Cookies we use">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead><tr className="border-b border-line text-ink"><th scope="col" className="py-2 pr-4 font-semibold">Name</th><th scope="col" className="py-2 pr-4 font-semibold">Purpose</th><th scope="col" className="py-2 font-semibold">How long</th></tr></thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.name} className="border-b border-line align-top"><td className="py-2.5 pr-4 font-mono text-[13px] text-ink">{r.name}</td><td className="py-2.5 pr-4">{r.purpose}</td><td className="py-2.5">{r.length}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </S>
      <S title="Your choices">
        <p>Because these cookies are needed for the app to work (mainly to keep you signed in), they don’t require consent under laws like the GDPR and ePrivacy rules. You can block or delete cookies in your browser settings, but you won’t be able to stay signed in.</p>
        <p>If we ever add optional cookies (for example analytics), we’ll ask for your consent first and you’ll be able to say no.</p>
      </S>
      <S title="Contact">
        <p><ContactLine /></p>
      </S>
    </LegalShell>
  );
}
