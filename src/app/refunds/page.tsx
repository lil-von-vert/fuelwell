import { ContactLine, LegalShell, S } from '@/components/legal';

export const metadata = { title: 'Refund Policy' };

export default function Refunds() {
  return (
    <LegalShell title="Refund Policy" intro={<p>FuelWell is <b className="text-ink">free to use</b>. We don’t charge for an account, and there are no subscriptions or in-app purchases — so there is nothing to refund.</p>}>
      <S title="If paid features are added later">
        <ul>
          <li>The price and what you get will be shown clearly before you pay, and nothing will be charged without your confirmation.</li>
          <li>Purchases made through the Apple App Store, Google Play or Samsung Galaxy Store will follow Apple’s, Google’s or Samsung’s refund process.</li>
          <li>You will keep any refund and cancellation rights given by the consumer laws where you live.</li>
          <li>We will update this page and tell you in the app before any paid feature starts.</li>
        </ul>
      </S>
      <S title="Questions">
        <p><ContactLine /></p>
      </S>
    </LegalShell>
  );
}
