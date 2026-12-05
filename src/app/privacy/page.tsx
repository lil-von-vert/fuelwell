import Link from 'next/link';
import { ContactLine, LegalShell, S } from '@/components/legal';
import { LEGAL } from '@/lib/legal';

export const metadata = { title: 'Privacy Policy' };

export default function Privacy() {
  return (
    <LegalShell title="Privacy Policy" intro={<p>This policy explains what information {LEGAL.operator} collects through FuelWell, why, who it is shared with, and the choices you have. We collect only what we need to run the app for you.</p>}>
      <S title="What we collect">
        <p><b>Account:</b> first name (last name is optional), username, email, date of birth and your password (stored only as a secure bcrypt hash).</p>
        <p><b>Questionnaire:</b> your answers about activity, goals, food preferences, schedule and, if you choose, height, weight, goal weight and health information (allergies, intolerances, conditions, medications, injuries). Optional questions are marked as optional.</p>
        <p><b>What you log:</b> meals, food photos you scan (we keep only a small thumbnail), water, workouts, steps, habits, weight, events, grocery lists, AI assistant conversations, reports you send us and support messages.</p>
        <p><b>Consent records:</b> the date you agreed to the Terms, gave consent for health information to be used, and (if you did) allowed AI features.</p>
        <p><b>Age signal from the app store (phone apps, when available):</b> where a law requires it (for example the Texas app store law), the FuelWell phone app will ask Apple’s App Store, Google Play or Samsung’s Galaxy Store for your age range and parental-consent status. This check isn’t in the app yet; until it is, FuelWell uses the birth date you give. When it is added, we’ll store only the age range and the date, and use them only to apply the right age protections.</p>
        <p><b>Security records:</b> to stop password guessing and spam, we count recent sign-in, sign-up and form attempts per IP address and per account. The counters store only a scrambled (hashed) version of the IP address or username and are cleared out automatically after they expire.</p>
        <p>We do <b>not</b> collect your location, contacts, advertising IDs or payment details.</p>
      </S>
      <S title="Why we use it">
        <ul>
          <li>To create your meal, workout and hydration plans and show your progress (the service you asked for).</li>
          <li>To keep you safe — for example, removing foods you’re allergic to and turning off weight-loss goals and fasting for under-18s.</li>
          <li>To keep your account secure and to answer support requests and reports.</li>
        </ul>
        <p>Health information is a special type of personal data. We use it <b>only with your explicit consent</b>, given when you sign up, and only to personalise FuelWell. You can withdraw consent by deleting your account.</p>
      </S>
      <S title="Phone permissions">
        <p>FuelWell asks for a device permission only when you use the feature that needs it, and works without it:</p>
        <ul>
          <li><b>Camera</b> — to photograph a meal or scan a barcode. Without it you can pick a photo, type the barcode or search for the food.</li>
          <li><b>Notifications</b> — for the meal, water and workout reminders you turn on. Without it, reminders still appear inside FuelWell.</li>
        </ul>
        <p>A photo you take or pick is used only for that scan (we keep a small thumbnail with the meal you save). FuelWell does not access your location, contacts or microphone.</p>
      </S>
      <S title="Analytics, ads and tracking">
        <p>FuelWell has <b>no advertising, no third-party analytics and no tracking cookies</b>. We don’t sell or rent your data, and we don’t use it for advertising. There are no third-party embeds (videos, social widgets or ad scripts) in the app.</p>
      </S>
      <S title="Who we share it with">
        <p>Only service providers that help run FuelWell, under contracts that restrict how they use data:</p>
        <ul>
          <li><b>Vercel</b> — hosts the website and app.</li>
          <li><b>Neon</b> — stores the database.</li>
          <li><b>Anthropic (Claude API)</b> — <b>only if you allow AI features</b>. When you then use the food scanner, describe a meal, ask for meal ideas, chat with the assistant or get AI-written plan tips, we send the photo or text you submit plus a short profile summary (first name, age, goals, foods you like and avoid, allergies and diet, schedule, activity and any health details you added) to produce an answer. Anthropic does not use API data to train its models and keeps it only for a limited period under its commercial terms. We don’t send your email address or account ID. If you don’t allow AI features, nothing is sent and FuelWell uses its built-in rules instead. You can turn AI features on or off anytime in Settings → Data &amp; privacy.</li>
          <li><b>Open Food Facts</b> — only the barcode number is sent when you look up a product.</li>
          <li><b>Fitbit</b> — only if you connect it. Access tokens are stored encrypted, and you can disconnect anytime.</li>
          <li><b>Email provider</b> — to send password-reset codes to your email address.</li>
        </ul>
        <p>These providers may process data in the United States and other countries. Where required, we rely on standard contractual safeguards for international transfers. We may also disclose information if the law requires it.</p>
      </S>
      <S title="How long we keep it">
        <p>We keep your data while your account is open. When you delete your account, your data is removed from our database immediately; host backups roll off within their normal retention period. Text already sent to Anthropic for an AI feature is deleted by Anthropic at the end of its retention period. Support messages and reports are kept only as long as needed to deal with them, and are deleted with your account. Security counters (see above) expire within minutes to hours.</p>
      </S>
      <S title="Your rights and controls">
        <ul>
          <li><b>Access and export:</b> download everything as a file in Settings → Data &amp; privacy.</li>
          <li><b>Correct:</b> edit your answers anytime in Settings.</li>
          <li><b>AI features:</b> allow or withdraw anytime in Settings → Data &amp; privacy. Withdrawing stops all AI requests straight away.</li>
          <li><b>Delete:</b> delete your account in Settings → Data &amp; privacy, or follow the steps on our <a href="/delete-account">account deletion page</a> (works even if you can’t sign in).</li>
          <li><b>Washington and other consumer health data laws:</b> see our <Link href="/consumer-health-data">Consumer Health Data Privacy Policy</Link>.</li>
          <li><b>Other rights:</b> depending on where you live (for example under the GDPR/UK GDPR or US state privacy laws such as the CCPA), you may also object to or restrict processing, and complain to your local data-protection authority. We don’t sell or “share” personal information for targeted advertising.</li>
        </ul>
      </S>
      <S title="Children and teens">
        <p>FuelWell is not for children under 13, and we don’t knowingly collect their data — if we learn we have, we delete it. If someone enters a birth date under 13 at sign-up, no account is created and the birth date isn’t stored on our servers; the device keeps only the date sign-up becomes possible, so sign-up stays blocked there. Teens aged 13–17 need a parent or guardian’s agreement and get age-appropriate guidance: they can log food and see the estimated calories and nutrients of what they eat, but never get daily calorie targets, weight-loss goals or recommendations, calorie cuts or fasting tools.</p>
      </S>
      <S title="Security">
        <p>Data is encrypted in transit (HTTPS). Passwords are hashed, sessions use random tokens stored as hashes, connected-app tokens are encrypted, and every request is checked so you can only see your own data. No system is perfectly secure, but we work to protect your information.</p>
      </S>
      <S title="Cookies">
        <p>We use only essential cookies to keep you signed in. See the <Link href="/cookies">Cookie Policy</Link>.</p>
      </S>
      <S title="Changes and contact">
        <p>If we make significant changes we’ll tell you in the app. <ContactLine /> {LEGAL.operator} is responsible for your data.</p>
      </S>
    </LegalShell>
  );
}
