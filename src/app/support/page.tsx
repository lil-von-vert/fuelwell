import { LegalShell, S } from '@/components/legal';
import { SupportForm } from '@/components/support-form';
import { LEGAL } from '@/lib/legal';

export const metadata = { title: 'Contact & support' };

export default function Support() {
  return (
    <LegalShell title="Contact & support" intro={<p>Questions, a bug, a privacy request or feedback? Send us a message and we’ll reply by email.</p>}>
      <div className="mt-6"><SupportForm /></div>
      <S title="Business details">
        <ul>
          <li><b>Service:</b> FuelWell — nutrition and fitness planning app</li>
          <li><b>Operated by:</b> {LEGAL.operator}</li>
          {LEGAL.country && <li><b>Country:</b> {LEGAL.country.replace(/^the\s+/i, '')}</li>}
          {LEGAL.email && <li><b>Email:</b> <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a></li>}
        </ul>
      </S>
      <S title="Privacy requests">
        <p>You can export or delete your data yourself anytime in <b>Settings → Data &amp; privacy</b> (<a href="/delete-account">how to delete your account</a>). For anything else (for example a question about how your data is used), choose “Privacy request” above.</p>
      </S>
      <S title="Need urgent help?">
        <p>FuelWell can’t give medical help. If you feel unwell, contact a doctor. In an emergency, call your local emergency number. If you’re struggling with eating, please reach out to a healthcare professional or an eating-disorder support line in your country.</p>
      </S>
    </LegalShell>
  );
}
