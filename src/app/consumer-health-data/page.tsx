import Link from 'next/link';
import { ContactLine, LegalShell, S } from '@/components/legal';
import { LEGAL } from '@/lib/legal';

export const metadata = { title: 'Consumer Health Data Privacy Policy' };

// Separate policy for US state consumer health data laws (Washington My Health My Data Act, RCW 19.373).
// Draft: needs legal review before it is relied on.
export default function ConsumerHealthData() {
  return (
    <LegalShell title="Consumer Health Data Privacy Policy" intro={<p>This policy covers the health-related information FuelWell handles, as required by Washington’s My Health My Data Act and similar state laws. It adds to our <Link href="/privacy" className="font-medium text-ink underline">Privacy Policy</Link>.</p>}>
      <S title="Health data we collect">
        <ul>
          <li>Health details you choose to add: allergies, intolerances, diet restrictions, health conditions, medications, injuries and clinician-advised diets.</li>
          <li>Body and activity details: height, weight, goal weight, activity level, sleep hours, workouts, steps, water and fasting sessions.</li>
          <li>What you eat: meals you log, food photo thumbnails, meal plans and nutrition estimates.</li>
          <li>Your age (from your birth date), used to apply under-18 protections.</li>
          <li>Anything health-related you write in the AI assistant, support messages or reports.</li>
        </ul>
        <p>We don’t collect location, so we don’t track visits to health care places.</p>
      </S>
      <S title="Where it comes from">
        <p>From you, when you fill in your profile and use the app. From Fitbit, only if you connect it. Some data is created by FuelWell from what you enter, such as plans, scores and AI estimates.</p>
      </S>
      <S title="Why we use it">
        <p>Only to provide FuelWell to you: building your meal, workout and water plans, keeping allergens out of suggestions, applying age protections, showing your progress, answering your requests and keeping your account secure. We ask for your consent to use health data when you sign up.</p>
      </S>
      <S title="Who we share it with">
        <p>We <b>never sell</b> consumer health data. We share it only with service providers that process it for us:</p>
        <ul>
          <li><b>Vercel</b> (hosting) and <b>Neon</b> (database).</li>
          <li><b>Anthropic</b> (AI), only if you separately allow AI features, and only the photo or text you submit plus a short profile summary.</li>
          <li><b>Fitbit</b>, only if you connect it.</li>
        </ul>
        <p>We don’t share it with advertisers, data brokers or other companies for their own use.</p>
      </S>
      <S title="Your rights">
        <ul>
          <li><b>See your data:</b> download it in Settings → Data &amp; privacy. The companies we share it with are listed above.</li>
          <li><b>Withdraw consent:</b> turn off AI features in Settings → Data &amp; privacy, or delete your account.</li>
          <li><b>Delete:</b> delete your account in Settings → Data &amp; privacy or on our <Link href="/delete-account">account deletion page</Link>. Data is removed from our database right away; backup copies expire on their own.</li>
        </ul>
        <p>You can also send a request through the <Link href="/support">support form</Link> (choose “Privacy”). We reply within 45 days. If we decline a request, you can appeal by replying with “Appeal”; if you’re still unhappy, you can contact the Washington State Attorney General.</p>
      </S>
      <S title="Contact">
        <p>{LEGAL.operator} is responsible for this data. <ContactLine /></p>
      </S>
    </LegalShell>
  );
}
