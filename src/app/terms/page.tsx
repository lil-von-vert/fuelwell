import Link from 'next/link';
import { ContactLine, LegalShell, S } from '@/components/legal';
import { LEGAL } from '@/lib/legal';

export const metadata = { title: 'Terms of Service' };

export default function Terms() {
  return (
    <LegalShell title="Terms of Service" intro={<p>These terms are an agreement between you and {LEGAL.operator} (“we”, “us”) about your use of the FuelWell website and app (“FuelWell”). By creating an account you agree to them. Please read them together with our <Link href="/privacy" className="font-medium text-ink underline">Privacy Policy</Link>.</p>}>
      <S title="1. Who can use FuelWell">
        <p>You must be at least <b>13 years old</b>. If you are under 18, you confirm that a parent or guardian has agreed to you using FuelWell. Accounts for under-18s show the estimated calories and nutrients of the food they log, and never show daily calorie targets, weight-loss goals or recommendations, calorie cuts or fasting tools.</p>
        <p>You agree to give accurate information and to keep your password private. You’re responsible for activity on your account.</p>
      </S>
      <S title="2. Not medical advice">
        <p>FuelWell provides <b>general nutrition, fitness and wellness information</b> for education. It is not a medical device and does not diagnose, treat, cure or prevent any disease. It is not a substitute for advice from a doctor, registered dietitian or other qualified professional.</p>
        <ul>
          <li>Talk to a healthcare professional before changing your diet or exercise, especially if you are pregnant or breastfeeding, have a medical condition, take medication, or have a history of disordered eating.</li>
          <li>Stop exercising and get help if you feel pain, dizziness or shortness of breath.</li>
          <li>In an emergency, call your local emergency number.</li>
        </ul>
      </S>
      <S title="3. Estimates and AI features">
        <p>Calorie, nutrient, hydration and activity numbers are <b>estimates</b> based on standard formulas, recipe data, food databases or AI analysis of photos. They can be wrong. AI features (the food scanner, assistant, meal ideas and plan summaries) can make mistakes — always check allergens and ingredients yourself, especially if you have a food allergy. You can report any AI answer that seems wrong or unsafe using the <b>Report</b> button.</p>
      </S>
      <S title="4. Your content">
        <p>You keep ownership of what you add, such as food photos, notes and logs. You give us permission to store and process it only to run FuelWell for you, as described in the Privacy Policy. Only upload photos you have the right to use.</p>
      </S>
      <S title="5. Acceptable use">
        <p>Don’t misuse FuelWell — for example by trying to access other people’s data, breaking security, overloading the service, scraping it, or using it to break the law. We may suspend accounts that do.</p>
      </S>
      <S title="6. Price">
        <p>FuelWell is currently <b>free</b>. There are no paid features or in-app purchases. If that ever changes, we’ll clearly show the price before you pay and update these terms. See our <Link href="/refunds">Refund Policy</Link>.</p>
      </S>
      <S title="7. Changes and availability">
        <p>We may update or remove features and may change these terms. If a change is significant, we’ll tell you in the app before it takes effect. We try to keep FuelWell available but can’t promise it will always be uninterrupted or error-free.</p>
      </S>
      <S title="8. Ending your account">
        <p>You can delete your account at any time in <b>Settings → Data &amp; privacy</b>. This permanently deletes your data. We may close accounts that break these terms.</p>
      </S>
      <S title="9. Liability">
        <p>FuelWell is provided “as is”. To the extent the law allows, we are not liable for indirect or consequential losses, or for decisions you make based on estimates or general information in the app. Nothing in these terms limits liability that cannot legally be limited, or your rights under the consumer laws where you live.</p>
      </S>
      <S title="10. Law">
        <p>{LEGAL.country ? `These terms are governed by the laws of ${LEGAL.country}. ` : ''}If you live in another country, you also keep any protections its consumer laws give you.</p>
      </S>
      <S title="11. Contact">
        <p><ContactLine /></p>
      </S>
    </LegalShell>
  );
}
